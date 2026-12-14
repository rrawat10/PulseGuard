begin;
insert into auth.users values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into pg_devices(id,user_id,name) values('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','test');
insert into pg_sessions(id,device_id,user_id,source) values('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','replay');
do $$declare p jsonb;a jsonb;j pg_jobs;begin
 for i in reverse 9..0 loop
 p=jsonb_build_object('session_id','00000000-0000-0000-0000-000000000004','device_id','00000000-0000-0000-0000-000000000003','source','replay','calibration_version','unverified','sequence',i);
 perform pg_ingest(p);a=pg_ingest(p);if not (a->>'duplicate')::boolean then raise exception 'retry not idempotent';end if;
 end loop;
 if(select count(*) from pg_chunks)<>10 or(select count(*)from pg_jobs)<>1 then raise exception 'duplicates';end if;
 begin perform pg_ingest(p||'{"extra":true}'::jsonb);raise exception 'accepted conflict';exception when others then if SQLERRM='accepted conflict' then raise;end if;end;
 select * into j from pg_claim();
 if j.state<>'leased' or j.attempts<>1 then raise exception 'claim';end if;
 if pg_finish(j.id,gen_random_uuid(),'{"measurement":{},"model":{}}') then raise exception 'bad lease accepted';end if;
 if not pg_finish(j.id,j.lease_token,'{"measurement":{},"model":{}}') then raise exception 'finish';end if;
 if(select count(*)from pg_results)<>1 then raise exception 'result';end if;
 -- A later overlapping window retains its measurement during a model retry.
 for i in 10..11 loop
 p=jsonb_build_object('session_id','00000000-0000-0000-0000-000000000004','device_id','00000000-0000-0000-0000-000000000003','source','replay','calibration_version','unverified','sequence',i);
 perform pg_ingest(p);
 end loop;
 select * into j from pg_claim();
 if j.window_index<>2 then raise exception 'rolling stride';end if;
 if not pg_finish(j.id,j.lease_token,'{"measurement":{"valid":true,"bpm":73},"model":{"status":"unavailable"}}','Model unavailable') then raise exception 'retry finish';end if;
 if not exists(select 1 from pg_results where id=j.id and measurement->>'bpm'='73' and model->>'status'='unavailable') then raise exception 'partial result lost';end if;
 if not exists(select 1 from pg_jobs where id=j.id and state='queued' and attempts=1) then raise exception 'retry not durable';end if;
 update pg_jobs set available_at=now()-interval '1 second' where id=j.id;
 select * into j from pg_claim();
 if j.attempts<>2 then raise exception 'retry claim';end if;
 if not pg_finish(j.id,j.lease_token,'{"measurement":{"valid":true,"bpm":73},"model":{"status":"valid"}}') then raise exception 'retry completion';end if;
 if (select count(*) from pg_results)<>2 or not exists(select 1 from pg_results where id=j.id and model->>'status'='valid') then raise exception 'idempotent upsert';end if;
 update pg_devices set revoked=true;
 begin perform pg_ingest(p||'{"sequence":12}'::jsonb);raise exception 'accepted revoked device';exception when others then if SQLERRM='accepted revoked device' then raise;end if;end;

end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$begin
 if exists(select 1 from pg_devices) or exists(select 1 from pg_chunks) or exists(select 1 from pg_results) then raise exception 'cross-user leakage';end if;
 if has_table_privilege('authenticated','pg_device_secrets','SELECT') or has_function_privilege('authenticated','pg_ingest(jsonb)','EXECUTE') then raise exception 'secret or privileged rpc exposed';end if;
 if has_table_privilege('authenticated','pulse_readings','INSERT') then raise exception 'untrusted measurements';end if;
end $$;
rollback;
