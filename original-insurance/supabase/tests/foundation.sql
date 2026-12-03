-- Synthetic checks; the transaction rolls back every fixture/calendar edit.
begin;
do $$
declare first_id uuid; second_id uuid; fixture jsonb;
begin
  assert public.hub_callback_due('2026-12-07 10:15 America/Los_Angeles') = '2026-12-07 11:15 America/Los_Angeles'::timestamptz, 'Monday callback';
  assert public.hub_callback_due('2026-12-04 17:10 America/Los_Angeles') = '2026-12-07 10:40 America/Los_Angeles'::timestamptz, 'Friday closing boundary';
  assert public.hub_callback_due('2026-12-05 12:00 America/Los_Angeles') = '2026-12-07 11:00 America/Los_Angeles'::timestamptz, 'Weekend arrival';
  assert public.hub_callback_due('2026-03-06 17:10 America/Los_Angeles') = '2026-03-09 10:40 America/Los_Angeles'::timestamptz, 'Spring DST';
  assert public.hub_callback_due('2026-10-30 17:10 America/Los_Angeles') = '2026-11-02 10:40 America/Los_Angeles'::timestamptz, 'Autumn DST';
  update public.hub_schedule set holidays=array['2026-12-07'::date];
  assert public.hub_callback_due('2026-12-04 17:10 America/Los_Angeles') = '2026-12-08 10:40 America/Los_Angeles'::timestamptz, 'Holiday rollover';
  fixture := jsonb_build_object('request_id',gen_random_uuid(),'fingerprint','synthetic-fixed-payload','name','Synthetic callback check','email','test@example.invalid','product','auto','method','Phone call');
  first_id := public.hub_accept_inquiry(fixture);
  second_id := public.hub_accept_inquiry(fixture);
  assert first_id = second_id, 'Retry returns same lead';
  assert (select count(*)=1 from public.hub_notifications where lead_id=first_id), 'Exactly one durable notification';
  assert (select count(*)=1 from public.hub_consent_events where lead_id=first_id), 'Exactly one quote consent';
  assert (select first_attempt_at is null from public.hub_leads where id=first_id), 'Receipt is not human response';
  update public.hub_notifications set state='failed', attempts=1, last_error='Synthetic mail outage' where lead_id=first_id;
  assert exists(select 1 from public.hub_leads where id=first_id), 'Mail failure preserves lead';
  begin
    perform public.hub_accept_inquiry(fixture || '{"fingerprint":"different-payload"}'::jsonb);
    raise exception 'Changed payload reused reference';
  exception when unique_violation then null;
  end;
  assert not has_table_privilege('anon','public.hub_leads','SELECT'), 'Anonymous cannot read leads';
  assert not has_table_privilege('authenticated','public.hub_staff','UPDATE'), 'Browser cannot grant roles';
  assert not has_function_privilege('authenticated','public.hub_accept_inquiry(jsonb)','EXECUTE'), 'Browser cannot bypass intake validation';
  assert (select bool_and(relrowsecurity) from pg_class where oid in ('public.hub_leads'::regclass,'public.hub_staff'::regclass,'public.hub_notifications'::regclass,'public.hub_activities'::regclass)), 'RLS enabled';
end;
$$;
set local role authenticated;
do $$ begin
  assert not public.hub_is_staff(), 'Missing active staff session denied';
  assert (select count(*)=0 from public.hub_leads), 'RLS hides records without verified session';
end; $$;
reset role;
rollback;
select 'PASS: six business-hour cases, idempotency, durable mail recovery, consent separation, grants and unauthenticated RLS' as result;
