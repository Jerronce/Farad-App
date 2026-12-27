-- Disposable EMPTY PostgreSQL only. This is a minimal dependency fixture, not production schema.
-- Run only under a throwaway DB/cluster superuser. No credentials, provider, real account data.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create table auth.sessions (id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create table public.prae_v3_memberships (owner_id uuid not null references auth.users(id),product text not null,primary key(owner_id,product));
create schema prae_migration;
create table prae_migration.links(project_id text not null,source_hash text not null,owner_id uuid not null references auth.users(id),primary key(project_id,source_hash,owner_id));
create table prae_migration.approvals(scope text not null,project_id text not null,source_hash text not null,owner_id uuid not null references auth.users(id),rolled_back_at timestamptz,foreign key(project_id,source_hash,owner_id) references prae_migration.links(project_id,source_hash,owner_id));
create function prae_migration.active_session(p_owner uuid,p_session uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_owner and (s.not_after is null or s.not_after>pg_catalog.now()))
$$;

create table public.prae_api_records (
 namespace text not null check(namespace in ('api_live_v2','api_stage_v2')),
 table_name text not null,record_id text not null,payload jsonb not null,
 revision bigint not null default 1,expires_at bigint,primary key(namespace,table_name,record_id)
);
alter table public.prae_api_records enable row level security;
revoke all on public.prae_api_records from public,anon,authenticated;
