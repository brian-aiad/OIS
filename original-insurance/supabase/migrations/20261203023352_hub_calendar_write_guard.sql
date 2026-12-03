create or replace function public.hub_save_calendar(expected_version integer, opens time, closes time, holidays date[], exceptions jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare current_version integer; entry jsonb;
begin
  if not public.hub_is_owner() then raise insufficient_privilege; end if;
  if opens is null or closes is null or closes<=opens or holidays is null or cardinality(holidays)>100
    or exceptions is null or jsonb_typeof(exceptions)<>'array' or jsonb_array_length(exceptions)>100 then raise exception 'Check hours, holidays and exceptions'; end if;
  select version into current_version from public.hub_schedule where id for update;
  if expected_version is null or current_version<>expected_version then raise exception 'Calendar changed. Reload before saving.' using errcode='40001'; end if;
  delete from public.hub_calendar_exceptions where day is not null;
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
