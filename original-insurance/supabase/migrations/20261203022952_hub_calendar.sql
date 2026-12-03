-- Owner-maintained business calendar. Existing inquiry deadlines remain historical facts.
create table public.hub_calendar_exceptions (
  day date primary key,
  closed boolean not null,
  open_time time,
  close_time time,
  note text not null check (length(note) between 1 and 200),
  check (closed or (open_time is not null and close_time is not null and close_time > open_time))
);
create table public.hub_admin_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.hub_staff(id),
  occurred_at timestamptz not null default now(),
  kind text not null,
  details jsonb not null
);
create index hub_admin_events_actor on public.hub_admin_events(actor_id);
alter table public.hub_calendar_exceptions enable row level security;
alter table public.hub_admin_events enable row level security;
revoke all on public.hub_calendar_exceptions,public.hub_admin_events from anon,authenticated;
grant select on public.hub_calendar_exceptions,public.hub_admin_events to authenticated;
grant all on public.hub_calendar_exceptions,public.hub_admin_events to service_role;
create policy staff_read on public.hub_calendar_exceptions for select to authenticated using ((select public.hub_is_staff()));
create policy owner_read on public.hub_admin_events for select to authenticated using ((select public.hub_is_owner()));

create or replace function public.hub_callback_due(arrived timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  schedule public.hub_schedule%rowtype;
  special public.hub_calendar_exceptions%rowtype;
  work_day date;
  candidate timestamptz := arrived;
  opens timestamptz;
  closes timestamptz;
  remaining interval := interval '1 hour';
  available interval;
begin
  if arrived is null then raise exception 'Arrival time required'; end if;
  select * into strict schedule from public.hub_schedule where id;
  work_day := (arrived at time zone schedule.timezone)::date;
  for i in 0..370 loop
    select * into special from public.hub_calendar_exceptions e where e.day=work_day;
    if (found and not special.closed) or (not found and extract(dow from work_day)::integer=any(schedule.weekdays) and not(work_day=any(schedule.holidays))) then
      opens := (work_day + coalesce(special.open_time,schedule.open_time)) at time zone schedule.timezone;
      closes := (work_day + coalesce(special.close_time,schedule.close_time)) at time zone schedule.timezone;
      candidate := greatest(candidate,opens);
      if candidate < closes then
        available := closes-candidate;
        if available >= remaining then return candidate+remaining; end if;
        remaining := remaining-available;
      end if;
    end if;
    work_day := work_day+1;
    candidate := work_day::timestamp at time zone schedule.timezone;
  end loop;
  raise exception 'No business opening found in configured calendar';
end;
$$;

create function public.hub_save_calendar(expected_version integer, opens time, closes time, holidays date[], exceptions jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare current_version integer; entry jsonb;
begin
  if not public.hub_is_owner() then raise insufficient_privilege; end if;
  if opens is null or closes is null or closes<=opens or holidays is null or cardinality(holidays)>100
    or exceptions is null or jsonb_typeof(exceptions)<>'array' or jsonb_array_length(exceptions)>100 then raise exception 'Check hours, holidays and exceptions'; end if;
  select version into current_version from public.hub_schedule where id for update;
  if expected_version is null or current_version<>expected_version then raise exception 'Calendar changed. Reload before saving.' using errcode='40001'; end if;
  delete from public.hub_calendar_exceptions;
  for entry in select value from jsonb_array_elements(exceptions) loop
    insert into public.hub_calendar_exceptions(day,closed,open_time,close_time,note)
    values ((entry->>'day')::date,(entry->>'closed')::boolean,nullif(entry->>'open_time','')::time,nullif(entry->>'close_time','')::time,entry->>'note');
  end loop;
  update public.hub_schedule set open_time=opens,close_time=closes,holidays=hub_save_calendar.holidays,version=version+1 where id;
  insert into public.hub_admin_events(actor_id,kind,details)
    values(auth.uid(),'Business calendar updated',jsonb_build_object('version',current_version+1,'opens',opens,'closes',closes,'holidays',holidays,'exceptions',exceptions));
  return current_version+1;
end;
$$;
revoke all on function public.hub_save_calendar(integer,time,time,date[],jsonb) from public,anon;
grant execute on function public.hub_save_calendar(integer,time,time,date[],jsonb) to authenticated;
