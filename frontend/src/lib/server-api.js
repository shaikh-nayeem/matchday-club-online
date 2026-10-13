import { env } from '$env/dynamic/private';
export const apiBase=()=> (env.API_URL||'http://localhost:3000/api').replace(/\/$/,'');
export const cookieName='matchday_session';
