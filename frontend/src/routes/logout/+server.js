import { error, redirect } from '@sveltejs/kit';
import { apiBase,cookieName } from '$lib/server-api';
export async function POST({cookies,request,url,fetch}){
 if(request.headers.get('origin')!==url.origin)error(403,'Invalid request origin');
 const token=cookies.get(cookieName);if(token){try{const r=await fetch(apiBase()+'/auth/logout',{method:'POST',headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});if(!r.ok&&r.status!==401)error(503,'Could not sign out. Try again.');}catch{error(503,'Server unavailable. Try signing out again.');}}
 cookies.delete(cookieName,{path:'/'});redirect(303,'/login');
}
