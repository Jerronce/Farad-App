-- Disposable fixture only. Run after test-bootstrap.sql and api-metadata-draft.sql; rollback all fixtures.
begin;
insert into auth.users(id) values('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
insert into auth.sessions values('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111',now()+interval '1 hour'),('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222',now()+interval '1 hour');
insert into prae_migration.links values('praehire-ai',repeat('a',64),'11111111-1111-4111-8111-111111111111'),('praehire-ai',repeat('b',64),'22222222-2222-4222-8222-222222222222');
insert into prae_migration.approvals values('company','praehire-ai',repeat('a',64),'11111111-1111-4111-8111-111111111111',null),('praehire','praehire-ai',repeat('b',64),'22222222-2222-4222-8222-222222222222',null);
insert into prae_company_api_read.bindings(owner_id,source_hash,legacy_uid,evidence_digest) values('11111111-1111-4111-8111-111111111111',repeat('a',64),'fixture-a',repeat('c',64)),('22222222-2222-4222-8222-222222222222',repeat('b',64),'fixture-b',repeat('d',64));
insert into public.prae_api_records(namespace,table_name,record_id,payload) values
 ('api_stage_v2','accounts','fixture-a',jsonb_build_object('ownerUid','fixture-a','planId','developer','expiresAt',floor(extract(epoch from now()+interval '1 hour')*1000)::bigint,'keyStatus','active','keyHash','fake-secret','reference','fake-reference')),
 ('api_stage_v2','usage','fixture-a_'||to_char(now() at time zone 'UTC','YYYY-MM'),jsonb_build_object('count',4)),
 ('api_stage_v2','accounts','fixture-b',jsonb_build_object('ownerUid','fixture-b','planId','free','keyStatus','active')),
 ('api_live_v2','accounts','fixture-a',jsonb_build_object('ownerUid','fixture-a','planId','business','keyStatus','active','expiresAt',floor(extract(epoch from now()+interval '1 hour')*1000)::bigint));
do $$
begin
 if has_schema_privilege('anon','prae_company_api_read','USAGE') or has_schema_privilege('authenticated','prae_company_api_read','USAGE') then raise exception 'Public access'; end if;
 if has_table_privilege('prae_company_api_read_runtime','public.prae_api_records','SELECT') or has_table_privilege('prae_company_api_read_runtime','prae_company_api_read.bindings','SELECT') then raise exception 'Runtime table privilege'; end if;
end $$;
set local role prae_company_api_read_runtime;
do $$
begin
 begin perform prae_company_api_read.metadata('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333');raise exception 'unexpected success'; exception when others then if sqlerrm='unexpected success' then raise; end if; end;
end $$;
reset role;
update prae_company_api_read.bindings set enabled=true;
set local role prae_company_api_read_runtime;
do $$
declare r jsonb;
begin
 r:=prae_company_api_read.metadata('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333');
 if r->>'plan_id'<>'developer' or r->>'requests_used'<>'4' or r->>'requests_remaining'<>'49996'
 or r->>'test_only'<>'true' or r ? 'keyHash' or r ? 'reference' or r ? 'ownerUid' or (select count(*) from jsonb_object_keys(r))<>9 then raise exception 'Bad metadata'; end if;
 begin perform prae_company_api_read.metadata('11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444');raise exception 'unexpected success'; exception when others then if sqlerrm='unexpected success' then raise; end if; end;
 begin perform prae_company_api_read.metadata('22222222-2222-4222-8222-222222222222','44444444-4444-4444-8444-444444444444');raise exception 'unexpected success'; exception when others then if sqlerrm='unexpected success' then raise; end if; end;
end $$;
reset role;
update public.prae_api_records set payload=jsonb_set(payload,'{ownerUid}','"fixture-b"'::jsonb) where namespace='api_stage_v2' and table_name='accounts' and record_id='fixture-a';
set local role prae_company_api_read_runtime;
do $$
begin
 begin perform prae_company_api_read.metadata('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333');raise exception 'unexpected success'; exception when others then if sqlerrm='unexpected success' then raise; end if; end;
end $$;
reset role;
update public.prae_api_records set payload=jsonb_set(payload,'{ownerUid}','"fixture-a"'::jsonb) where namespace='api_stage_v2' and table_name='accounts' and record_id='fixture-a';
-- A numeric owner value must not match the textual UID even if ->> would coerce it.
update prae_company_api_read.bindings set legacy_uid='123' where owner_id='11111111-1111-4111-8111-111111111111';
insert into public.prae_api_records(namespace,table_name,record_id,payload)
 values('api_stage_v2','accounts','123',jsonb_build_object('ownerUid',123,'planId','free','keyStatus','active'));
set local role prae_company_api_read_runtime;
do $$
begin
 begin perform prae_company_api_read.metadata('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333');raise exception 'unexpected success'; exception when others then if sqlerrm='unexpected success' then raise; end if; end;
end $$;
reset role;
update prae_company_api_read.bindings set legacy_uid='fixture-a' where owner_id='11111111-1111-4111-8111-111111111111';
delete from auth.sessions where id='33333333-3333-4333-8333-333333333333';
set local role prae_company_api_read_runtime;
do $$
begin
 begin perform prae_company_api_read.metadata('11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333');raise exception 'unexpected success'; exception when others then if sqlerrm='unexpected success' then raise; end if; end;
end $$;
reset role;
rollback;
select 'typed company API metadata fixture checks passed' as receipt;
