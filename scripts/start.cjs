const {spawn}=require('node:child_process');const path=require('node:path');
const root=path.resolve(__dirname,'..');const children=[];let closing=false;
function stop(code){if(closing)return;closing=true;for(const child of children)child.kill('SIGTERM');setTimeout(()=>{for(const child of children)child.kill('SIGKILL');process.exit(code);},2500).unref();process.exitCode=code;}
function launch(dir,file,env){const c=spawn(process.execPath,[file],{cwd:path.join(root,dir),env,stdio:'inherit'});children.push(c);c.on('error',()=>stop(1));c.on('exit',code=>{if(!closing)stop(code||1);});return c;}
(async()=>{
 const origin=(process.env.WEB_ORIGIN||process.env.RENDER_EXTERNAL_URL||'').replace(/\/$/,'');
 if(!origin.startsWith('https://')&&process.env.ALLOW_LOCAL_TEST!=='true')throw Error('Render must provide RENDER_EXTERNAL_URL or set WEB_ORIGIN to your HTTPS address.');
 launch('backend','dist/main.js',{...process.env,API_BIND:'127.0.0.1',PORT:'3001',UPLOAD_DIR:'/tmp/matchday-uploads'});
 let ready=false;for(let i=0;i<90&&!closing;i++){try{ready=(await fetch('http://127.0.0.1:3001/api/health',{signal:AbortSignal.timeout(1000)})).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,1000));}
 if(!ready)throw Error('Backend startup failed. Check database, private bucket and environment settings.');
 const env={...process.env};for(const key of Object.keys(env))if(/^(SUPABASE_|DATABASE_|DB_|ADMIN_|JWT_)/.test(key))delete env[key];
 launch('frontend','build/index.js',{...env,NODE_ENV:'production',PORT:process.env.PORT||'10000',HOST:'0.0.0.0',ORIGIN:origin,API_URL:'http://127.0.0.1:3001/api',BODY_SIZE_LIMIT:'28M'});
})().catch(e=>{console.error(e.message);stop(1);});
process.on('SIGTERM',()=>stop(0));process.on('SIGINT',()=>stop(0));
