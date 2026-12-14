begin;
alter table public.rauzee_members add column display_name text;
alter table public.rauzee_items add column manual_owner_id uuid
  references public.rauzee_members(user_id) on delete set null;

-- Keep the override across snapshots and pauses, never across stages or closure.
create or replace function public.rauzee_route_item() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
  if new.source_type <> 'loan' then return new; end if;
  if new.lifecycle in ('COMPLETED','CANCELED') or
     (tg_op='UPDATE' and new.step_id is distinct from old.step_id) then
    new.manual_owner_id := null;
  end if;
  if new.lifecycle <> 'ACTIVE' then
    new.owner_user_ids := '{}';
  elsif new.manual_owner_id is not null then
    new.owner_user_ids := array[new.manual_owner_id];
  else
    new.owner_user_ids := coalesce((select array_remove(array[s.owner_user_id,s.second_user_id],null)
      from rauzee_step_owners s where s.step_id=new.step_id),'{}');
  end if;
  new.owner_user_id := case when cardinality(new.owner_user_ids)=1 then new.owner_user_ids[1] end;
  if tg_op='UPDATE' and (new.step_id is distinct from old.step_id
      or new.owner_user_ids is distinct from old.owner_user_ids
      or new.manual_owner_id is distinct from old.manual_owner_id
      or new.lifecycle is distinct from old.lifecycle) then
    new.version := old.version+1;
  end if;
  return new;
end $$;

create trigger rauzee_route_manual before update of manual_owner_id
  on public.rauzee_items for each row execute function public.rauzee_route_item();

-- Manual changes have a single, authored event written by rauzee_transfer.
create or replace function public.rauzee_log_handoff() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
  if new.manual_owner_id is distinct from old.manual_owner_id
     and new.step_id is not distinct from old.step_id and new.lifecycle=old.lifecycle
     and (new.manual_owner_id is not null or exists
       (select 1 from rauzee_members where user_id=old.manual_owner_id)) then
    return null;
  end if;
  insert into rauzee_events(event_id,work_item_id,actor_user_id,previous_date,previous_owner,payload)
    values(gen_random_uuid(),new.work_item_id,null,old.next_contact_on,old.owner_user_id,
      jsonb_build_object('kind','handoff','from_step',old.step_name,'to_step',new.step_name,
        'previous_owners',old.owner_user_ids,'owner_user_ids',new.owner_user_ids,
        'next_date',new.next_contact_on,'lifecycle',new.lifecycle));
  return null;
end $$;

create function public.rauzee_transfer(p_user uuid,p_event jsonb) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare
  manager boolean;
  before_item rauzee_items;
  after_item rauzee_items;
  prior rauzee_events;
  target uuid := (p_event->>'owner_user_id')::uuid;
  eid uuid := (p_event->>'event_id')::uuid;
  wid uuid := (p_event->>'work_item_id')::uuid;
begin
  select supervisor into manager from rauzee_members where user_id=p_user;
  if not found then return '{"status":403}'; end if;
  if p_event->>'kind' is distinct from 'transfer' or not (p_event ? 'owner_user_id')
      or eid is null or wid is null then return '{"status":422}'; end if;

  select * into before_item from rauzee_items where work_item_id=wid
    and source_type='loan' and lifecycle='ACTIVE' for update;
  -- Retries return only a receipt, even after the sender lost access.
  select * into prior from rauzee_events where event_id=eid;
  if found then
    if prior.actor_user_id=p_user and prior.work_item_id=wid
       and (prior.payload - array['previous_owners','owner_user_ids','next_date','from_step','to_step'])=p_event
       and prior.payload->>'kind'='transfer' then
      return '{"status":200,"replayed":true}';
    end if;
    return '{"status":409}';
  end if;
  if before_item.work_item_id is null or not (manager or p_user=any(before_item.owner_user_ids))
    then return '{"status":404}'; end if;
  if before_item.version is distinct from (p_event->>'version')::integer then return '{"status":409}'; end if;
  if target is null then
    if before_item.manual_owner_id is null or not exists
      (select 1 from rauzee_step_owners where step_id=before_item.step_id
        and coalesce(owner_user_id,second_user_id) is not null)
      then return '{"status":422}'; end if;
  else
    if before_item.owner_user_ids=array[target] then return '{"status":422}'; end if;
    perform 1 from rauzee_members where user_id=target and nullif(trim(display_name),'') is not null;
    if not found then return '{"status":422}'; end if;
  end if;
  update rauzee_items set manual_owner_id=target where work_item_id=wid returning * into after_item;
  insert into rauzee_events(event_id,work_item_id,actor_user_id,previous_date,previous_owner,payload)
    values(eid,wid,p_user,before_item.next_contact_on,before_item.owner_user_id,
      p_event || jsonb_build_object('previous_owners',before_item.owner_user_ids,
        'owner_user_ids',after_item.owner_user_ids,'next_date',after_item.next_contact_on,
        'from_step',before_item.step_name,'to_step',after_item.step_name));
  return '{"status":200,"replayed":false}';
exception when unique_violation then
  return '{"status":409}';
end $$;
revoke all on function public.rauzee_transfer(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.rauzee_transfer(uuid,jsonb) to service_role;
commit;
