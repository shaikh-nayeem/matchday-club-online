import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';
@Injectable()
export class CloudStorage {
 private client:SupabaseClient;
 private bucket=process.env.SUPABASE_BUCKET||'club-media';
 constructor(){
  const url=process.env.SUPABASE_URL||'',key=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
  if(!url.startsWith('https://')||!key)throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Render Environment.');
  this.client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 }
 async initialize(){const {data,error}=await this.client.storage.getBucket(this.bucket);if(error||!data)throw new Error('Create a private Supabase Storage bucket named '+this.bucket+' and check the server key.');if(data.public)throw new Error('The '+this.bucket+' bucket must be private. Turn off Public bucket in Supabase.');}
 async put(name:string,path:string,mime:string){const {error}=await this.client.storage.from(this.bucket).upload(name,await readFile(path),{contentType:mime,upsert:false});if(error)throw new ServiceUnavailableException('Cloud upload failed. Ask the admin to check storage limits.');}
 async remove(name:string){const {error}=await this.client.storage.from(this.bucket).remove([name]);if(error)throw new ServiceUnavailableException('Cloud deletion failed. Please try again.');}
 async url(name:string){const {data,error}=await this.client.storage.from(this.bucket).createSignedUrl(name,120);if(error||!data)throw new ServiceUnavailableException('Unable to load this file. Please try again.');return data.signedUrl;}
}
