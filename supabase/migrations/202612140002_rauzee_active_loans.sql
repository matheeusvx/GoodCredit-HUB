-- Existing records remain hidden until their situation is confirmed.
alter table public.rauzee_items add column lifecycle text
  check (lifecycle in ('ACTIVE','COMPLETED','CANCELED','PAUSED'));

-- Null batch records failure without invalidating the previous successful snapshot.
create or replace function public.rauzee_import(p_type text, p_started timestamptz, p_rows jsonb)
returns boolean language plpgsql set search_path = public, pg_temp as $$
begin
  if p_type <> 'loan' or exists (
    select 1 from jsonb_array_elements(p_rows) r
    where coalesce(r->>'lifecycle','') not in ('ACTIVE','COMPLETED','CANCELED','PAUSED')
  ) then raise exception 'Invalid loan lifecycle or source'; end if;
  insert into rauzee_sync as s values (p_type,p_started,
    case when p_rows is not null then now() end,p_rows is null)
  on conflict(source_type) do update set started_at=p_started,
    succeeded_at=coalesce(excluded.succeeded_at,s.succeeded_at), failed=excluded.failed
  where s.started_at < p_started;
  if not found then return false; end if;
  if p_rows is null then return true; end if;
  insert into rauzee_items(source_type,source_id,lifecycle,client_name,phone,person_id,
    step_id,step_name,kanban_id,kanban_name,tags,pendency_count,source_created_at,source_updated_at,synced_at)
  select p_type,r.source_id,r.lifecycle,r.client_name,r.phone,r.person_id,r.step_id,r.step_name,
    r.kanban_id,r.kanban_name,r.tags,r.pendency_count,r.source_created_at,r.source_updated_at,now()
  from jsonb_populate_recordset(null::rauzee_items,p_rows) r
  on conflict(source_type,source_id) do update set
    lifecycle=excluded.lifecycle,client_name=excluded.client_name,phone=excluded.phone,person_id=excluded.person_id,
    step_id=excluded.step_id,step_name=excluded.step_name,kanban_id=excluded.kanban_id,
    kanban_name=excluded.kanban_name,tags=excluded.tags,pendency_count=excluded.pendency_count,
    source_created_at=excluded.source_created_at,source_updated_at=excluded.source_updated_at,
    synced_at=excluded.synced_at;
  return true;
end $$;

create or replace function public.rauzee_event(p_user uuid, p_event jsonb)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  item rauzee_items;
  prior rauzee_events;
  supervisor_access boolean;
  action text := p_event->>'kind';
  due date := (p_event->>'next_date')::date;
  assignee uuid := (p_event->>'owner_user_id')::uuid;
  ts timestamptz;
begin
  select supervisor into supervisor_access from rauzee_members where user_id=p_user;
  if not found then return '{"status":403}'; end if;
  select * into item from rauzee_items where work_item_id=(p_event->>'work_item_id')::uuid
    and source_type='loan' and lifecycle='ACTIVE'
    and (supervisor_access or owner_user_id=p_user) for update;
  if not found then return '{"status":404}'; end if;
  select * into prior from rauzee_events where event_id=(p_event->>'event_id')::uuid;
  if found then
    if prior.actor_user_id=p_user and prior.payload=p_event then
      return jsonb_build_object('status',200,'item',item,'replayed',true);
    end if;
    return '{"status":409}';
  end if;
  if item.version is distinct from (p_event->>'version')::integer then return '{"status":409}'; end if;
  if action='assign' and not supervisor_access then return '{"status":403}'; end if;
  if action='assign' and assignee is not null and not exists
    (select 1 from rauzee_members where user_id=assignee) then return '{"status":422}'; end if;
  if (action='schedule' and item.next_contact_on is not null)
    or (action in ('cancel','reschedule') and item.next_contact_on is null)
    or (action in ('schedule','reschedule') and due is null)
    or due < (now() at time zone 'America/Sao_Paulo')::date then return '{"status":422}'; end if;
  insert into rauzee_events(event_id,work_item_id,actor_user_id,previous_date,previous_owner,payload)
    values ((p_event->>'event_id')::uuid,item.work_item_id,p_user,item.next_contact_on,item.owner_user_id,p_event)
    on conflict do nothing returning occurred_at into ts;
  if not found then return '{"status":409}'; end if;
  update rauzee_items set version=version+1,
    owner_user_id=case when action='assign' then assignee else owner_user_id end,
    next_contact_on=case when action='assign' then next_contact_on else due end,
    next_action=case when action='assign' then next_action when due is not null then p_event->>'next_action' end,
    contact_target=case when action='assign' then contact_target when due is not null then p_event->>'contact_target' end,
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
  skip_rows int := coalesce((p_query->>'cursor')::int,0);
  selected text := coalesce(p_query->>'queue','all');
  scope text := coalesce(p_query->>'owner','all');
begin
  select supervisor into can_manage from rauzee_members where user_id=p_user;
  if not found then return '{"status":403}'; end if;
  if p_query ? 'work_item_id' then
    return coalesce((select jsonb_build_object('status',200,'item',i,'events',
      coalesce((select jsonb_agg(e order by e.occurred_at desc) from
        (select * from rauzee_events where work_item_id=i.work_item_id
        order by occurred_at desc,event_id limit 50 offset skip_rows) e),'[]'))
      from rauzee_items i where i.work_item_id=(p_query->>'work_item_id')::uuid
      and i.source_type='loan' and i.lifecycle='ACTIVE'
      and (can_manage or i.owner_user_id=p_user)), '{"status":404}');
  end if;
  return (
    with base as (
      select i.*, (i.synced_at<s.succeeded_at) as missing_from_latest,
        today-(source_updated_at at time zone 'America/Sao_Paulo')::date as idle_days,
        today-(last_contact_at at time zone 'America/Sao_Paulo')::date as days_since_contact,
        case when next_contact_on is null then 'unscheduled' when next_contact_on<today then 'overdue'
          when next_contact_on=today then 'today' else 'upcoming' end as queue
      from rauzee_items i join rauzee_sync s using(source_type)
      where i.source_type='loan' and i.lifecycle='ACTIVE' and (can_manage or owner_user_id=p_user)
        and (scope='all' or (scope='me' and owner_user_id=p_user)
          or (scope='unassigned' and owner_user_id is null) or owner_user_id::text=scope)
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
    select jsonb_build_object('status',200,'today',today,'canManage',can_manage,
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
