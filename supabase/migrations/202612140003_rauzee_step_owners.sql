-- Single GoodCredit office. IDs confirmed against the banker loan list.
create table public.rauzee_step_owners (
  step_id text primary key,
  step_name text unique not null,
  owner_user_id uuid references public.rauzee_members on delete set null,
  second_user_id uuid references public.rauzee_members on delete set null,
  check (owner_user_id <> second_user_id)
);
alter table public.rauzee_step_owners enable row level security;
revoke all on public.rauzee_step_owners from public,anon,authenticated,service_role;
grant select on public.rauzee_step_owners to service_role;
insert into public.rauzee_step_owners(step_id,step_name) values
('11158','Prospecção'),('11159','Crédito'),('11161','Engenharia'),
('11162','FGTS'),('11163','Jurídico'),('11164','Finalização');

alter table public.rauzee_items add column owner_user_ids uuid[] not null default '{}';

alter table public.rauzee_members add column view_all boolean not null default false;

-- Automatic handoffs have no human author.
alter table public.rauzee_events alter column actor_user_id drop not null;
alter table public.rauzee_events add constraint rauzee_event_author
  check (actor_user_id is not null or coalesce(payload->>'kind','')='handoff');

create function public.rauzee_route_item() returns trigger
language plpgsql set search_path = public,pg_temp as $$
begin
  if new.source_type <> 'loan' then return new; end if;
  new.owner_user_ids := coalesce((select array_remove(array[s.owner_user_id,s.second_user_id],null)
    from rauzee_step_owners s where s.step_id=new.step_id and new.lifecycle='ACTIVE'),'{}');
  new.owner_user_id := case when cardinality(new.owner_user_ids)=1 then new.owner_user_ids[1] end;
  if tg_op='UPDATE' and (new.step_id is distinct from old.step_id
      or new.owner_user_ids is distinct from old.owner_user_ids
      or new.lifecycle is distinct from old.lifecycle) then
    new.version := old.version+1;
  end if;
  return new;
end $$;
create trigger rauzee_route_item before insert or update of step_id,lifecycle,owner_user_id,owner_user_ids
  on public.rauzee_items for each row execute function public.rauzee_route_item();

create function public.rauzee_log_handoff() returns trigger
language plpgsql set search_path = public,pg_temp as $$
begin
  insert into rauzee_events(event_id,work_item_id,actor_user_id,previous_date,previous_owner,payload)
    values(gen_random_uuid(),new.work_item_id,null,old.next_contact_on,old.owner_user_id,
      jsonb_build_object('kind','handoff','from_step',old.step_name,'to_step',new.step_name,
        'previous_owners',old.owner_user_ids,'owner_user_ids',new.owner_user_ids,
        'next_date',new.next_contact_on,'lifecycle',new.lifecycle));
  return null;
end $$;
create trigger rauzee_log_handoff after update on public.rauzee_items for each row
  when (new.source_type='loan' and (new.step_id is distinct from old.step_id
    or new.owner_user_ids is distinct from old.owner_user_ids))
  execute function public.rauzee_log_handoff();

-- Reassign all active items in a stage when its designated member changes.
create function public.rauzee_refresh_step() returns trigger
language plpgsql set search_path = public,pg_temp as $$
begin
  update rauzee_items set step_id=new.step_id
    where source_type='loan' and lifecycle='ACTIVE' and step_id=new.step_id;
  return null;
end $$;
create trigger rauzee_refresh_step after update of owner_user_id,second_user_id on public.rauzee_step_owners
  for each row when (new.owner_user_id is distinct from old.owner_user_id
    or new.second_user_id is distinct from old.second_user_id)
  execute function public.rauzee_refresh_step();
revoke execute on function public.rauzee_route_item(),public.rauzee_log_handoff(),
  public.rauzee_refresh_step() from public,anon,authenticated;

-- Remove old individual ownership until the corresponding stage is configured.
update public.rauzee_items set owner_user_id=null
  where source_type='loan' and owner_user_id is not null;

create or replace function public.rauzee_event(p_user uuid, p_event jsonb)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  item rauzee_items;
  prior rauzee_events;
  supervisor_access boolean;
  action text := p_event->>'kind';
  due date := (p_event->>'next_date')::date;
  ts timestamptz;
begin
  select supervisor into supervisor_access from rauzee_members where user_id=p_user;
  if not found then return '{"status":403}'; end if;
  select * into item from rauzee_items where work_item_id=(p_event->>'work_item_id')::uuid
    and source_type='loan' and lifecycle='ACTIVE'
    and (supervisor_access or p_user=any(owner_user_ids)) for update;
  if not found then return '{"status":404}'; end if;
  select * into prior from rauzee_events where event_id=(p_event->>'event_id')::uuid;
  if found then
    if prior.actor_user_id=p_user and prior.payload=p_event then
      return jsonb_build_object('status',200,'item',item,'replayed',true);
    end if;
    return '{"status":409}';
  end if;
  if item.version is distinct from (p_event->>'version')::integer then return '{"status":409}'; end if;
  if action is null or action not in ('schedule','reschedule','cancel','attempt','contact') then
    return '{"status":422}';
  end if;
  if (action='schedule' and item.next_contact_on is not null)
    or (action in ('cancel','reschedule') and item.next_contact_on is null)
    or (action in ('schedule','reschedule') and due is null)
    or due < (now() at time zone 'America/Sao_Paulo')::date then return '{"status":422}'; end if;
  insert into rauzee_events(event_id,work_item_id,actor_user_id,previous_date,previous_owner,payload)
    values ((p_event->>'event_id')::uuid,item.work_item_id,p_user,item.next_contact_on,item.owner_user_id,p_event)
    on conflict do nothing returning occurred_at into ts;
  if not found then return '{"status":409}'; end if;
  update rauzee_items set version=version+1,
    next_contact_on=due,
    next_action=case when due is not null then p_event->>'next_action' end,
    contact_target=case when due is not null then p_event->>'contact_target' end,
    last_attempt_at=case when action in ('attempt','contact') then ts else last_attempt_at end,
    last_contact_at=case when action='contact' then ts else last_contact_at end
  where work_item_id=item.work_item_id returning * into item;
  return jsonb_build_object('status',200,'item',item,'replayed',false);
end $$;

create or replace function public.rauzee_queue(p_user uuid,p_query jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_temp as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  can_manage boolean;
  can_view_all boolean;
  skip_rows int := coalesce((p_query->>'cursor')::int,0);
  selected text := coalesce(p_query->>'queue','all');
  scope text := coalesce(p_query->>'owner','all');
begin
  select supervisor, supervisor or view_all into can_manage,can_view_all from rauzee_members where user_id=p_user;
  if not found then return '{"status":403}'; end if;
  if p_query ? 'work_item_id' then
    return coalesce((select jsonb_build_object('status',200,'item',i,'canEdit',can_manage or p_user=any(i.owner_user_ids),'events',
      coalesce((select jsonb_agg(e order by e.occurred_at desc) from
        (select * from rauzee_events where work_item_id=i.work_item_id
        order by occurred_at desc,event_id limit 50 offset skip_rows) e),'[]'))
      from rauzee_items i where i.work_item_id=(p_query->>'work_item_id')::uuid
      and i.source_type='loan' and i.lifecycle='ACTIVE'
      and (can_view_all or p_user=any(i.owner_user_ids))), '{"status":404}');
  end if;
  return (
    with base as (
      select i.*, (can_manage or p_user=any(i.owner_user_ids)) as can_edit, (i.synced_at<s.succeeded_at) as missing_from_latest,
        today-(source_updated_at at time zone 'America/Sao_Paulo')::date as idle_days,
        today-(last_contact_at at time zone 'America/Sao_Paulo')::date as days_since_contact,
        case when next_contact_on is null then 'unscheduled' when next_contact_on<today then 'overdue'
          when next_contact_on=today then 'today' else 'upcoming' end as queue
      from rauzee_items i join rauzee_sync s using(source_type)
      where i.source_type='loan' and i.lifecycle='ACTIVE' and (can_view_all or p_user=any(owner_user_ids))
        and (scope='all' or (scope='me' and p_user=any(owner_user_ids))
          or (scope='unassigned' and cardinality(owner_user_ids)=0) or scope=any(owner_user_ids::text[]))
        and (not p_query ? 'type' or i.source_type=p_query->>'type')
        and (not p_query ? 'step' or step_id=p_query->>'step')
        and (not p_query ? 'tag' or (p_query->>'tag')=any(tags))
        and (not p_query ? 'q' or strpos(lower(client_name),lower(p_query->>'q'))>0)
        and (not p_query ? 'minIdleDays' or (p_query->>'minIdleDays'='unknown' and source_updated_at is null)
          or today-(source_updated_at at time zone 'America/Sao_Paulo')::date>=nullif(p_query->>'minIdleDays','unknown')::int)
    ), page as (
      select * from base where selected='all' or queue=selected
        or (selected='week' and next_contact_on between today+1 and today+7)
      order by case when p_query->>'sort'='idle' or selected='unscheduled' then source_updated_at end nulls last,
        next_contact_on nulls last,last_contact_at nulls first,work_item_id
      limit 51 offset skip_rows
    )
    select jsonb_build_object('status',200,'today',today,'canManage',can_manage,'canViewAll',can_view_all,
      'items',coalesce((select jsonb_agg(t) from (select * from page limit 50) t),'[]'),
      'nextCursor',case when (select count(*) from page)>50 then skip_rows+50 end,
      'counts',(select jsonb_build_object('all',count(*),'today',count(*) filter(where queue='today'),
        'overdue',count(*) filter(where queue='overdue'),'upcoming',count(*) filter(where queue='upcoming'),
        'week',count(*) filter(where next_contact_on between today+1 and today+7),
        'unscheduled',count(*) filter(where queue='unscheduled')) from base),
      'steps',(select jsonb_agg(jsonb_build_object('name',st.label,
        'id',(select min(step_id) from base where step_name=st.label),
        'count',(select count(*) from base where step_name=st.label)) order by st.pos)
        from unnest(array['Prospecção','Crédito','Engenharia','FGTS','Jurídico','Finalização'])
          with ordinality as st(label,pos)),
      'sync',coalesce((select jsonb_object_agg(source_type,jsonb_build_object(
        'lastSuccessfulSyncAt',succeeded_at,'failed',failed)) from rauzee_sync where source_type='loan'),'{}'))
  );
end $$;
