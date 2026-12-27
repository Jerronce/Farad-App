-- Company developer API metadata projection, STAGING-ONLY.
-- Existing public.prae_api_records data remains authoritative; no write/checkout/key operation.
begin;
create schema prae_company_api_read;
revoke all on schema prae_company_api_read from public,anon,authenticated;
create role prae_company_api_read_runtime nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
-- Trusted migration operator must verify the HMAC link and exact legacy account id
-- offline against approved evidence before provisioning this private binding.
create table prae_company_api_read.bindings (
 owner_id uuid primary key references auth.users(id) on delete restrict,
 project_id text not null default 'praehire-ai' check(project_id='praehire-ai'),
 source_hash text not null check(source_hash ~ '^[0-9a-f]{64}$'),
 legacy_uid text not null unique check(legacy_uid ~ '^[A-Za-z0-9_-]{1,128}$'),
 evidence_digest text not null check(evidence_digest ~ '^[0-9a-f]{64}$'),
 enabled boolean not null default false,
 foreign key(project_id,source_hash,owner_id) references prae_migration.links(project_id,source_hash,owner_id)
);
alter table prae_company_api_read.bindings enable row level security;
revoke all on all tables in schema prae_company_api_read from public,anon,authenticated;
create function prae_company_api_read.metadata(p_owner uuid,p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 b prae_company_api_read.bindings%rowtype;
 account_row jsonb; usage_row jsonb; plan_id text; key_state text; account_state text;
 allowance integer; rate_limit integer; consumed integer:=0; expiry bigint;
 epoch_ms bigint:=floor(extract(epoch from pg_catalog.now())*1000)::bigint;
 period text:=pg_catalog.to_char(pg_catalog.now() at time zone 'UTC','YYYY-MM');
begin
 if p_owner is null or p_session is null or not prae_migration.active_session(p_owner,p_session) then raise exception 'API account unavailable'; end if;
 perform 1 from auth.sessions s where s.id=p_session and s.user_id=p_owner
 and (s.not_after is null or s.not_after>pg_catalog.now()) for share;
 if not found then raise exception 'API account unavailable'; end if;
 select * into strict b from prae_company_api_read.bindings where owner_id=p_owner and enabled for share;
 perform 1 from prae_migration.approvals a where a.scope='company' and a.project_id=b.project_id
 and a.owner_id=p_owner and a.source_hash=b.source_hash and a.rolled_back_at is null for share;
 if not found then raise exception 'API account unavailable'; end if;
 -- Stage namespace fixed, no role/client-selectable namespace or UID, no live data.
 select a.payload,u.payload into strict account_row,usage_row
 from public.prae_api_records a left join public.prae_api_records u
 on u.namespace='api_stage_v2' and u.table_name='usage' and u.record_id=b.legacy_uid||'_'||period
 where a.namespace='api_stage_v2' and a.table_name='accounts' and a.record_id=b.legacy_uid;
 if pg_catalog.jsonb_typeof(account_row)<>'object' or pg_catalog.jsonb_typeof(account_row->'ownerUid') is distinct from 'string' or account_row->>'ownerUid' is distinct from b.legacy_uid then raise exception 'API account unavailable'; end if;
 plan_id:=account_row->>'planId';
 case plan_id
 when 'free' then allowance:=2000; rate_limit:=15;
 when 'starter' then allowance:=10000; rate_limit:=60;
 when 'developer' then allowance:=50000; rate_limit:=180;
 when 'pro' then allowance:=200000; rate_limit:=600;
 when 'business' then allowance:=750000; rate_limit:=1800;
 else raise exception 'API account unavailable'; end case;
 key_state:=coalesce(account_row->>'keyStatus','not-issued');
 if key_state not in ('active','revoked','not-issued') then raise exception 'API account unavailable'; end if;
 if account_row ? 'expiresAt' and account_row->'expiresAt' <> 'null'::jsonb then
  if pg_catalog.jsonb_typeof(account_row->'expiresAt')<>'number' or account_row->>'expiresAt' !~ '^[0-9]{1,15}$' then raise exception 'API account unavailable'; end if;
  expiry:=(account_row->>'expiresAt')::bigint;
 end if;
 if plan_id<>'free' and expiry is null then raise exception 'API account unavailable'; end if;
 account_state:=case when plan_id<>'free' and expiry<=epoch_ms then 'expired' else 'active' end;
 if usage_row is not null then
  if pg_catalog.jsonb_typeof(usage_row)<>'object' or pg_catalog.jsonb_typeof(usage_row->'count') is distinct from 'number'
  or usage_row->>'count' !~ '^[0-9]{1,9}$' then raise exception 'API account unavailable'; end if;
  consumed:=(usage_row->>'count')::integer;
 end if;
 return pg_catalog.jsonb_build_object('plan_id',plan_id,'status',account_state,'requests_used',consumed,'requests_remaining',greatest(0,allowance-consumed),
 'monthly_limit',allowance,'rate_limit_per_minute',rate_limit,'expires_at',expiry,'key_status',key_state,'test_only',true);
end $$;
revoke all on all functions in schema prae_company_api_read from public,anon,authenticated;
grant usage on schema prae_company_api_read to prae_company_api_read_runtime;
grant execute on function prae_company_api_read.metadata(uuid,uuid) to prae_company_api_read_runtime;
commit;
