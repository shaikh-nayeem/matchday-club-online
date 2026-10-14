import { fail, redirect } from '@sveltejs/kit';
import { apiBase, cookieName } from '$lib/server-api';
export async function load({fetch,setHeaders}){setHeaders({'cache-control':'private, no-store'});try{const r=await fetch(apiBase()+'/club');return {club:r.ok?await r.json():null};}catch{return {club:null};}}
async function submit(event,register){
 const {request,cookies,fetch,url}=event;const f=await request.formData();
 const payload={email:String(f.get('email')||''),password:String(f.get('password')||'')};if(register)payload.name=String(f.get('name')||'');
 let r;try{r=await fetch(apiBase()+(register?'/auth/register':'/auth/login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});}catch{return fail(503,{message:'The server is starting or unavailable. A free server may take a minute to wake up. Please try again shortly.',mode:register?'register':'login'});}
 const data=await r.json();if(!r.ok)return fail(r.status,{message:Array.isArray(data.message)?data.message.join('. '):data.message||'Request failed',mode:register?'register':'login'});
 if(register)return {success:true,message:data.message,mode:'login'};
 cookies.set(cookieName,data.access_token,{path:'/',httpOnly:true,sameSite:'strict',secure:url.protocol==='https:',maxAge:data.expires_in});redirect(303,'/');
}
export const actions={login:e=>submit(e,false),register:e=>submit(e,true)};
