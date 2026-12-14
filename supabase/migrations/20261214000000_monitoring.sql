-- Additive research monitoring schema. No production deployment is performed by this change.
create table public.pg_devices (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 name text not null check(length(name) between 1 and 80), revoked boolean not null default false,
 created_at timestamptz not null default now(), unique(id,user_id)
);
create table public.pg_device_secrets (device_id uuid primary key references public.pg_devices on delete cascade, secret_hash text not null);
create table public.pg_sessions (
 id uuid primary key default gen_random_uuid(), device_id uuid not null, user_id uuid not null,
 source text not null check(source in ('hardware','replay')), state text not null default 'active' check(state in ('active','stopped')),
 calibration_version text not null default 'unverified', calibration jsonb, created_at timestamptz not null default now(), stopped_at timestamptz,
 foreign key(device_id,user_id) references public.pg_devices(id,user_id) on delete cascade, unique(id,device_id,user_id)
);
create unique index pg_one_active_session on public.pg_sessions(device_id) where state='active';
create table public.pg_chunks (
 id uuid primary key default gen_random_uuid(), session_id uuid not null,device_id uuid not null,user_id uuid not null,
 sequence bigint not null check(sequence>=0),packet jsonb not null,created_at timestamptz not null default now(),
 foreign key(session_id,device_id,user_id) references public.pg_sessions(id,device_id,user_id) on delete cascade,unique(session_id,sequence)
);
create table public.pg_jobs (
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.pg_sessions on delete cascade,
 window_index bigint not null,state text not null default 'queued' check(state in ('queued','leased','done','failed')),
 attempts int not null default 0, lease_token uuid,lease_until timestamptz,available_at timestamptz not null default now(),error text,
 unique(session_id,window_index)
);
create table public.pg_results (
 id uuid primary key references public.pg_jobs on delete cascade,user_id uuid not null references auth.users on delete cascade,
 session_id uuid not null references public.pg_sessions on delete cascade,source text not null check(source in ('hardware','replay')),
 first_sample_index bigint not null,measurement jsonb not null,model jsonb not null,created_at timestamptz not null default now()
);
create index pg_devices_owner on public.pg_devices(user_id);
create index pg_results_owner_time on public.pg_results(user_id,created_at desc);
create index pg_results_session_index on public.pg_results(session_id,first_sample_index desc);
create index pg_jobs_pending on public.pg_jobs(available_at) where state in ('queued','leased');
-- No client writes to trusted measurements, predictions, queues, device secrets or notifications.
revoke insert,update,delete on public.pulse_readings,public.health_reports,public.disease_predictions from authenticated,anon;
-- User upload insertion remains allowed but cannot create trusted live chunks/results.
create or replace function public.pg_prediction_owner() returns trigger language plpgsql set search_path=public as $$
begin if not exists(select 1 from ecg_readings where id=new.ecg_reading_id and user_id=new.user_id) then raise exception 'reading owner mismatch';end if;return new;end $$;
create trigger pg_prediction_owner before insert or update on public.disease_predictions for each row execute function public.pg_prediction_owner();
do $$ declare t text;begin
 foreach t in array array['pg_devices','pg_sessions','pg_chunks','pg_results'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('create policy owner_read on public.%I for select to authenticated using(user_id=auth.uid())',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;
alter table public.pg_device_secrets enable row level security;
alter table public.pg_jobs enable row level security;
revoke all on public.pg_device_secrets,public.pg_jobs from anon,authenticated;
grant all on public.pg_device_secrets,public.pg_jobs to service_role;
-- Validate packet in Edge Function first; transaction binds owner, locks session and queues complete windows.
create function public.pg_ingest(p jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare s pg_sessions; old jsonb; seq bigint=(p->>'sequence')::bigint; w bigint;begin
 select * into s from pg_sessions where id=(p->>'session_id')::uuid for update;
 if s.id is null or s.state<>'active' or s.device_id<>(p->>'device_id')::uuid or s.source<>p->>'source' or s.calibration_version<>p->>'calibration_version' or not exists(select 1 from pg_devices where id=s.device_id and not revoked) then raise exception 'inactive session'; end if;
 select packet into old from pg_chunks where session_id=s.id and sequence=seq;
 if old is not null then if old<>p then raise exception 'conflicting retry'; end if;return jsonb_build_object('accepted',true,'duplicate',true);end if;
 if (select count(*) from pg_chunks where session_id=s.id and created_at>now()-interval '1 minute')>=120 then raise exception 'rate limit';end if;
 insert into pg_chunks(session_id,device_id,user_id,sequence,packet)values(s.id,s.device_id,s.user_id,seq,p);
 for w in select generate_series(greatest(0,seq-9),seq) loop
 if w%2=0 and (select count(*) from pg_chunks where session_id=s.id and sequence between w and w+9)=10 then
 insert into pg_jobs(session_id,window_index)values(s.id,w) on conflict do nothing;end if;end loop;
 return jsonb_build_object('accepted',true,'duplicate',false);
end $$;
create function public.pg_claim() returns setof public.pg_jobs language plpgsql security definer set search_path=public as $$
begin
 update pg_jobs set state='failed',error='retry limit' where attempts>=4 and state in ('queued','leased') and coalesce(lease_until,available_at)<now();
 return query update pg_jobs set state='leased',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '120 seconds'
 where id=(select id from pg_jobs where attempts<4 and ((state='queued' and available_at<=now()) or(state='leased' and lease_until<now())) order by available_at for update skip locked limit 1) returning *;
end $$;
create function public.pg_finish(j uuid,t uuid,result jsonb,err text default null) returns boolean language plpgsql security definer set search_path=public as $$
declare job pg_jobs;s pg_sessions;begin
 select * into job from pg_jobs where id=j and lease_token=t and state='leased' and lease_until>now() for update;
 if job.id is null then return false;end if;
 select * into s from pg_sessions where id=job.session_id;
 if result is not null then
 insert into pg_results(id,user_id,session_id,source,first_sample_index,measurement,model) values(j,s.user_id,s.id,s.source,job.window_index*500,result->'measurement',result->'model')
 on conflict(id) do update set measurement=excluded.measurement,model=excluded.model;
 end if;
 if err is not null then update pg_jobs set state=case when attempts>=4 then 'failed' else 'queued' end,error=left(err,200),available_at=now()+interval '30 seconds',lease_until=null where id=j;return true;end if;
 update pg_jobs set state='done',lease_until=null where id=j;return true;
end $$;
revoke all on function public.pg_ingest(jsonb),public.pg_claim(),public.pg_finish(uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.pg_ingest(jsonb),public.pg_claim(),public.pg_finish(uuid,uuid,jsonb,text) to service_role;
-- Publish only owner-readable telemetry. Secrets/jobs are deliberately excluded.
do $$ declare t text;begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
 foreach t in array array['pg_devices','pg_sessions','pg_chunks','pg_results'] loop
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then execute format('alter publication supabase_realtime add table public.%I',t);end if;
 end loop;end if;end $$;
