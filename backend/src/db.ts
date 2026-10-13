import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
@Injectable()
export class Db implements OnModuleDestroy {
 readonly pool:Pool;
 constructor(){
  const url=new URL(process.env.DATABASE_URL||'postgresql://localhost/postgres');
  // Never let URL sslmode parameters override certificate verification.
  for(const name of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(name);
  const cert=process.env.DATABASE_CA_CERT?.replace(/\\n/g,'\n');
  this.pool=new Pool({...(process.env.DB_HOST?{host:process.env.DB_HOST,port:5432,user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:'postgres'}:{connectionString:url.toString()}),max:3,connectionTimeoutMillis:20000,
      ssl:process.env.DATABASE_SSL==='false'?false:{rejectUnauthorized:process.env.DATABASE_SSL_VERIFY!=='false',...(cert?{ca:cert}:{})}});
 }
 async query(sql:string,args:any[]=[]){const c=await this.pool.connect();try{await c.query('SET search_path TO matchday');return (await c.query(sql,args)).rows;}finally{c.release();}}
 async initialize(){const c=await this.pool.connect();try{
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(819241)');
  await c.query('CREATE SCHEMA IF NOT EXISTS matchday');await c.query('SET LOCAL search_path TO matchday');
  await c.query(await readFile(join(process.cwd(),'database/schema.sql'),'utf8'));
  await c.query(`REVOKE ALL ON SCHEMA matchday FROM PUBLIC;
   REVOKE ALL ON ALL TABLES IN SCHEMA matchday FROM PUBLIC;
   DO $$ DECLARE role_name text; table_name text; BEGIN
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
     IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA matchday FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA matchday FROM %I',role_name);
     END IF;
    END LOOP;
    FOR table_name IN SELECT tablename FROM pg_tables WHERE schemaname='matchday' LOOP
     EXECUTE format('ALTER TABLE matchday.%I ENABLE ROW LEVEL SECURITY',table_name);
    END LOOP;
   END $$;`);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
 async transaction<T>(fn:(c:PoolClient)=>Promise<T>):Promise<T>{const c=await this.pool.connect();try{await c.query('BEGIN');await c.query('SET LOCAL search_path TO matchday');await c.query('SELECT pg_advisory_xact_lock(819241)');const r=await fn(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
 async onModuleDestroy(){await this.pool.end();}
}
