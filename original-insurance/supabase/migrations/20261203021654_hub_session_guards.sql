-- An enrolled authenticator requires an AAL2 token for every staff operation.
create or replace function public.hub_is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.hub_staff s join auth.sessions a on a.user_id = s.id
    where s.id = (select auth.uid()) and s.active
      and a.id::text = (select auth.jwt()->>'session_id')
      and a.created_at > s.revoked_before
      and (not exists (select 1 from auth.mfa_factors f where f.user_id=s.id and f.status='verified')
        or (select auth.jwt()->>'aal')='aal2')
  );
$$;

create function public.hub_manage_staff(employee uuid, enabled boolean, revoke_sessions boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.hub_is_owner() then raise insufficient_privilege; end if;
  if employee = auth.uid() then raise exception 'Use sign out for your own session; another owner must offboard you'; end if;
  if enabled is null or revoke_sessions is null then raise exception 'Provide the intended access state'; end if;
  update public.hub_staff set active=enabled,
    revoked_before=case when revoke_sessions or not enabled then clock_timestamp() else revoked_before end
    where id=employee;
  if not found then raise exception 'Employee not found'; end if;
end;
$$;
revoke all on function public.hub_manage_staff(uuid,boolean,boolean) from public,anon;
grant execute on function public.hub_manage_staff(uuid,boolean,boolean) to authenticated;
create index hub_leads_owner on public.hub_leads(owner_id);
create index hub_activities_actor on public.hub_activities(actor_id);
create index hub_consent_lead on public.hub_consent_events(lead_id);
create or replace function public.hub_log_callback(
  lead uuid, expected_version integer, outcome text, note text,
  next_action text, next_at timestamptz, assigned_to uuid
) returns public.hub_leads
language plpgsql security definer set search_path = '' as $$
declare item public.hub_leads%rowtype; stamp timestamptz := clock_timestamp();
begin
  if not public.hub_is_staff() then raise insufficient_privilege; end if;
  if outcome is null or outcome not in ('Reached','Left message','Wrong number','Customer requested later contact','Closed','Assigned') then
    raise exception 'Choose a supported callback outcome';
  end if;
  if note is null or length(trim(note)) not between 1 and 2000 then raise exception 'Record an outcome note'; end if;
  if assigned_to is not null and not exists (select 1 from public.hub_staff where id=assigned_to and active) then
    raise exception 'Choose an active employee';
  end if;
  if outcome <> 'Closed' and (next_action is null or length(trim(next_action)) not between 1 and 300 or next_at is null or next_at <= stamp) then
    raise exception 'Set a future next action';
  end if;
  select * into item from public.hub_leads where id = lead for update;
  if not found then raise exception 'Lead not found'; end if;
  if expected_version is null or item.version <> expected_version then raise exception 'Newer changes exist. Reload the record.' using errcode='40001'; end if;
  if item.stage in ('Bound','Closed') then raise exception 'Reopen the case before logging activity'; end if;
  update public.hub_leads set
    owner_id = assigned_to,
    first_attempt_at = case when outcome in ('Reached','Left message','Wrong number','Customer requested later contact') then coalesce(first_attempt_at,stamp) else first_attempt_at end,
    first_contact_at = case when outcome in ('Reached','Customer requested later contact') then coalesce(first_contact_at,stamp) else first_contact_at end,
    stage = case when outcome='Closed' then 'Closed' when outcome in ('Reached','Customer requested later contact') then 'Reached' when outcome in ('Left message','Wrong number') and stage='New' then 'Attempted' else stage end,
    closed_reason = case when outcome='Closed' then note else closed_reason end,
    next_action = case when outcome='Closed' then '' else hub_log_callback.next_action end,
    next_action_at = case when outcome='Closed' then stamp else next_at end,
    version = version+1, updated_at=stamp
    where id=lead returning * into item;
  insert into public.hub_activities (lead_id,actor_id,kind,note,next_action,next_action_at)
    values (lead,auth.uid(),outcome,note,item.next_action,item.next_action_at);
  return item;
end;
$$;
