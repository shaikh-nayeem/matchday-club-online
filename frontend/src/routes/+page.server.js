import { redirect, error } from '@sveltejs/kit';
import { apiBase, cookieName } from '$lib/server-api';
export async function load({cookies,fetch,setHeaders}){
 setHeaders({'cache-control':'private, no-store'});const token=cookies.get(cookieName);if(!token)redirect(303,'/login');let r;
 try{r=await fetch(apiBase()+'/auth/me',{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});}catch{error(503,'Club server unavailable. Please wait a minute and refresh.');}
 if(r.status===401){cookies.delete(cookieName,{path:'/'});redirect(303,'/login');}if(!r.ok)error(503,'Club server unavailable.');return {user:await r.json()};
}
