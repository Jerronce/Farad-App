-- Additive storage for the existing developer API adapter. No product/customer tables are changed.
create table if not exists public.prae_api_records (
 namespace text not null check(namespace in ('api_live_v2','api_stage_v2')),
 table_name text not null,
 record_id text not null,
 payload jsonb not null,
 revision bigint not null default 1,
 expires_at bigint,
 primary key(namespace,table_name,record_id)
);
alter table public.prae_api_records enable row level security;
revoke all on public.prae_api_records from public, anon, authenticated;
create index if not exists prae_api_expiry on public.prae_api_records(namespace,expires_at) where expires_at is not null;
create or replace function public.prae_api_read(p_namespace text,p_table text,p_id text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare item public.prae_api_records;
begin
 if p_namespace not in ('api_live_v2','api_stage_v2') or p_table !~ '^[a-z_]{1,32}$' or p_id !~ '^[A-Za-z0-9_:.@+-]{1,250}$' then raise exception 'Invalid record address'; end if;
 select * into item from public.prae_api_records where namespace=p_namespace and table_name=p_table and record_id=p_id;
 if not found then return jsonb_build_object('value',null,'revision',0); end if;
 return jsonb_build_object('value',item.payload,'revision',item.revision);
end $$;
create or replace function public.prae_api_commit(p_namespace text,p_reads jsonb,p_writes jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare entry jsonb; current_revision bigint; expiry bigint;
begin
 if p_namespace not in ('api_live_v2','api_stage_v2') or jsonb_typeof(p_reads)<>'array' or jsonb_typeof(p_writes)<>'array' or jsonb_array_length(p_reads)>30 or jsonb_array_length(p_writes)>30 then raise exception 'Invalid commit'; end if;
 perform pg_advisory_xact_lock(hashtext('prae_api_'||p_namespace));
 for entry in select value from jsonb_array_elements(p_reads) loop
  if (entry->>'table') !~ '^[a-z_]{1,32}$' or (entry->>'id') !~ '^[A-Za-z0-9_:.@+-]{1,250}$' then raise exception 'Invalid read'; end if;
  select revision into current_revision from public.prae_api_records where namespace=p_namespace and table_name=entry->>'table' and record_id=entry->>'id';
  if coalesce(current_revision,0)<>(entry->>'revision')::bigint then return jsonb_build_object('committed',false); end if;
 end loop;
 for entry in select value from jsonb_array_elements(p_writes) loop
  if (entry->>'table') !~ '^[a-z_]{1,32}$' or (entry->>'id') !~ '^[A-Za-z0-9_:.@+-]{1,250}$' or jsonb_typeof(entry->'value')<>'object' then raise exception 'Invalid write'; end if;
  expiry:=case when jsonb_typeof(entry->'value'->'expiresAt')='number' then (entry->'value'->>'expiresAt')::bigint else null end;
  insert into public.prae_api_records(namespace,table_name,record_id,payload,expires_at) values(p_namespace,entry->>'table',entry->>'id',entry->'value',expiry)
  on conflict(namespace,table_name,record_id) do update set payload=excluded.payload,expires_at=excluded.expires_at,revision=public.prae_api_records.revision+1;
 end loop;
 -- Bounded cleanup only for expired API counters; keys, purchases and customer records are retained.
 delete from public.prae_api_records where ctid in(select ctid from public.prae_api_records where namespace=p_namespace and table_name in ('rates','control') and expires_at < (extract(epoch from clock_timestamp())*1000)::bigint-604800000 limit 100);
 return jsonb_build_object('committed',true);
end $$;
revoke all on function public.prae_api_read(text,text,text) from public, anon, authenticated;
revoke all on function public.prae_api_commit(text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.prae_api_read(text,text,text) to service_role;
grant execute on function public.prae_api_commit(text,jsonb,jsonb) to service_role;
