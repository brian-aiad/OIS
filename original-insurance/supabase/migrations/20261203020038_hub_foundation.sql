-- OIS Hub: invitation-only staff, durable intake and callback work.
-- Apply to a dedicated OIS development project. No production records in fixtures.
create table public.hub_staff (
  id uuid primary key references auth.users(id),
  display_name text not null check (length(display_name) between 1 and 100),
  role text not null check (role in ('owner', 'staff')),
  active boolean not null default true,
  revoked_before timestamptz not null default '-infinity',
  created_at timestamptz not null default now()
);

create table public.hub_schedule (
  id boolean primary key default true check (id),
  timezone text not null default 'America/Los_Angeles' check (timezone = 'America/Los_Angeles'),
  open_time time not null default '10:00',
  close_time time not null default '17:30',
  weekdays integer[] not null default array[1,2,3,4,5],
  holidays date[] not null default '{}',
  version integer not null default 1,
  check (close_time > open_time),
  check (cardinality(weekdays) > 0 and weekdays <@ array[0,1,2,3,4,5,6])
);
insert into public.hub_schedule (id) values (true);

create function public.hub_is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.hub_staff s join auth.sessions a on a.user_id = s.id
    where s.id = (select auth.uid()) and s.active
      and a.id::text = (select auth.jwt()->>'session_id')
      and a.created_at > s.revoked_before
  );
$$;
create function public.hub_is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.hub_is_staff() and exists (
    select 1 from public.hub_staff where id = (select auth.uid()) and role = 'owner'
  );
$$;

-- Convert each day's wall-clock opening independently so DST is handled by Postgres.
create function public.hub_callback_due(arrived timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  schedule public.hub_schedule%rowtype;
  day date;
  candidate timestamptz := arrived;
  opens timestamptz;
  closes timestamptz;
  remaining interval := interval '1 hour';
  available interval;
begin
  if arrived is null then raise exception 'Arrival time required'; end if;
  select * into strict schedule from public.hub_schedule where id;
  day := (arrived at time zone schedule.timezone)::date;
  for i in 0..370 loop
    if extract(dow from day)::integer = any(schedule.weekdays)
       and not (day = any(schedule.holidays)) then
      opens := (day + schedule.open_time) at time zone schedule.timezone;
      closes := (day + schedule.close_time) at time zone schedule.timezone;
      candidate := greatest(candidate, opens);
      if candidate < closes then
        available := closes - candidate;
        if available >= remaining then return candidate + remaining; end if;
        remaining := remaining - available;
      end if;
    end if;
    day := day + 1;
    candidate := (day + schedule.open_time) at time zone schedule.timezone;
  end loop;
  raise exception 'No business opening found in configured calendar';
end;
$$;

create table public.hub_leads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  request_fingerprint text not null,
  contact_name text not null check (length(contact_name) between 1 and 160),
  email text,
  phone text,
  product text not null,
  preferred_language text,
  preferred_method text,
  preferred_time text,
  source text not null default 'website',
  attribution jsonb not null default '{}',
  arrived_at timestamptz not null default now(),
  callback_due_at timestamptz not null,
  first_attempt_at timestamptz,
  first_contact_at timestamptz,
  owner_id uuid references public.hub_staff(id),
  stage text not null default 'New' check (stage in ('New','Attempted','Reached','Gathering information','Quoted','Decision pending','Bound','Closed')),
  next_action text not null default 'First human callback',
  next_action_at timestamptz not null,
  closed_reason text,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
create index hub_leads_due on public.hub_leads (next_action_at) where stage not in ('Bound','Closed');

create table public.hub_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.hub_leads(id),
  actor_id uuid references public.hub_staff(id),
  kind text not null,
  note text not null,
  occurred_at timestamptz not null default now(),
  next_action text,
  next_action_at timestamptz
);
create index hub_activities_lead on public.hub_activities (lead_id, occurred_at);

create table public.hub_notifications (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null unique references public.hub_leads(id),
  state text not null default 'pending' check (state in ('pending','sent','failed')),
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  sent_at timestamptz,
  last_error text
);

create table public.hub_consent_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.hub_leads(id),
  purpose text not null,
  channel text not null,
  wording_version text not null,
  granted boolean not null,
  occurred_at timestamptz not null default now()
);

alter table public.hub_staff enable row level security;
alter table public.hub_schedule enable row level security;
alter table public.hub_leads enable row level security;
alter table public.hub_activities enable row level security;
alter table public.hub_notifications enable row level security;
alter table public.hub_consent_events enable row level security;

revoke all on public.hub_staff, public.hub_schedule, public.hub_leads, public.hub_activities,
  public.hub_notifications, public.hub_consent_events from anon, authenticated;
grant select on public.hub_staff, public.hub_schedule, public.hub_leads, public.hub_activities,
  public.hub_notifications, public.hub_consent_events to authenticated;
grant all on public.hub_staff, public.hub_schedule, public.hub_leads, public.hub_activities,
  public.hub_notifications, public.hub_consent_events to service_role;

create policy staff_read on public.hub_staff for select to authenticated using ((select public.hub_is_staff()));
create policy schedule_read on public.hub_schedule for select to authenticated using ((select public.hub_is_staff()));
create policy leads_read on public.hub_leads for select to authenticated using ((select public.hub_is_staff()));
create policy activities_read on public.hub_activities for select to authenticated using ((select public.hub_is_staff()));
create policy notifications_read on public.hub_notifications for select to authenticated using ((select public.hub_is_staff()));
create policy consent_read on public.hub_consent_events for select to authenticated using ((select public.hub_is_staff()));

-- Only the validated intake server can call this. Lead and notification commit together.
create function public.hub_accept_inquiry(payload jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  existing public.hub_leads%rowtype;
  lead_id uuid;
  arrived timestamptz := clock_timestamp();
  due timestamptz;
  assigned uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(payload->>'request_id', 0));
  select * into existing from public.hub_leads where request_id = (payload->>'request_id')::uuid;
  if found then
    if existing.request_fingerprint <> payload->>'fingerprint' then
      raise exception 'Request reference already used for different answers' using errcode = '23505';
    end if;
    return existing.id;
  end if;
  due := public.hub_callback_due(arrived);
  select id into assigned from public.hub_staff where active and role = 'owner' order by created_at limit 1;
  insert into public.hub_leads (
    request_id, request_fingerprint, contact_name, email, phone, product,
    preferred_language, preferred_method, preferred_time, attribution,
    arrived_at, callback_due_at, next_action_at, owner_id
  ) values (
    (payload->>'request_id')::uuid, payload->>'fingerprint', payload->>'name',
    nullif(payload->>'email',''), nullif(payload->>'phone',''), payload->>'product',
    payload->>'language', payload->>'method', payload->>'time', coalesce(payload->'attribution','{}'),
    arrived, due, due, assigned
  ) returning id into lead_id;
  insert into public.hub_notifications (lead_id) values (lead_id);
  insert into public.hub_activities (lead_id,kind,note) values (lead_id,'Received','Website inquiry accepted');
  insert into public.hub_consent_events (lead_id,purpose,channel,wording_version,granted)
    values (lead_id,'quote_request',coalesce(payload->>'method','unspecified'),'existing-intake-v1',true);
  return lead_id;
end;
$$;

-- An expected revision protects assignment, first-response evidence and next steps together.
create function public.hub_log_callback(
  lead uuid, expected_version integer, outcome text, note text,
  next_action text, next_at timestamptz, assigned_to uuid
) returns public.hub_leads
language plpgsql security definer set search_path = '' as $$
declare item public.hub_leads%rowtype; stamp timestamptz := clock_timestamp();
begin
  if not public.hub_is_staff() then raise insufficient_privilege; end if;
  if outcome not in ('Reached','Left message','Wrong number','Customer requested later contact','Closed','Assigned') then
    raise exception 'Choose a supported callback outcome';
  end if;
  if length(trim(note)) not between 1 and 2000 then raise exception 'Record an outcome note'; end if;
  if assigned_to is not null and not exists (select 1 from public.hub_staff where id=assigned_to and active) then
    raise exception 'Choose an active employee';
  end if;
  if outcome <> 'Closed' and (length(trim(next_action)) not between 1 and 300 or next_at is null or next_at <= stamp) then
    raise exception 'Set a future next action';
  end if;
  select * into item from public.hub_leads where id = lead for update;
  if not found then raise exception 'Lead not found'; end if;
  if item.version <> expected_version then raise exception 'Newer changes exist. Reload the record.' using errcode='40001'; end if;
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

revoke all on function public.hub_is_staff(), public.hub_is_owner(), public.hub_callback_due(timestamptz),
  public.hub_accept_inquiry(jsonb), public.hub_log_callback(uuid,integer,text,text,text,timestamptz,uuid) from public, anon, authenticated;
grant execute on function public.hub_is_staff(), public.hub_is_owner() to authenticated;
grant execute on function public.hub_callback_due(timestamptz), public.hub_accept_inquiry(jsonb) to service_role;
grant execute on function public.hub_log_callback(uuid,integer,text,text,text,timestamptz,uuid) to authenticated;
