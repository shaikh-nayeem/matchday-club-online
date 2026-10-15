import { CanActivate, ExecutionContext, ForbiddenException, HttpException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Db } from './db';
const scrypt=promisify(scryptCallback);
export const Public=()=>SetMetadata('public',true);
export const Admin=()=>SetMetadata('admin',true);
export async function hashPassword(password:string){const salt=randomBytes(16).toString('hex');const hash=await scrypt(password,salt,64) as Buffer;return `${salt}:${hash.toString('hex')}`;}
export async function checkPassword(password:string,stored:string){const [salt,key]=stored.split(':');const actual=await scrypt(password,salt,64) as Buffer;const expected=Buffer.from(key,'hex');return expected.length===actual.length&&timingSafeEqual(actual,expected);}
export const safeUser=(u:any)=>({id:u.id,name:u.name,email:u.email,role:u.role,status:u.status,bio:u.bio,created_at:u.created_at,has_avatar:!!u.avatar_name});
@Injectable()
export class Auth {
 private secret=process.env.JWT_SECRET||'';
 private attempts=new Map<string,{count:number,until:number}>();
 constructor(private db:Db,private jwt:JwtService){if(this.secret.length<32||this.secret.startsWith('CHANGE_'))throw new Error('Set JWT_SECRET in .env to 32+ random characters. Read START-HERE.md.');}
 async seed(){
  if((await this.db.query("SELECT id FROM users WHERE role='admin'")).length)return;
  const email=(process.env.ADMIN_EMAIL||'').trim().toLowerCase(),password=process.env.ADMIN_PASSWORD||'';
  if(!email.includes('@')||password.length<12||password.startsWith('CHANGE_'))throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env before first startup.');
  const hash=await hashPassword(password);
  await this.db.transaction(async c=>{if(!(await c.query("SELECT id FROM users WHERE role='admin'")).rows.length)await c.query("INSERT INTO users(name,email,password_hash,role,status) VALUES($1,$2,$3,'admin','active')",[process.env.ADMIN_NAME||'Nayeem',email,hash]);});
 }
 rate(key:string){
  const now=Date.now();for(const [k,v] of this.attempts)if(v.until<now)this.attempts.delete(k);
  const item=this.attempts.get(key)||{count:0,until:now+60000};item.count++;this.attempts.set(key,item);
  if(item.count>20)throw new HttpException('Too many attempts. Wait one minute.',429);
 }
 async login(email:string,password:string,ip:string){
  this.rate(ip);const [u]=await this.db.query('SELECT * FROM users WHERE email=$1',[email.trim().toLowerCase()]);
  if(!u||!(await checkPassword(password,u.password_hash)))throw new UnauthorizedException('Incorrect email or password');
  if(u.status!=='active')throw new ForbiddenException(u.status==='pending'?'Your account is waiting for admin approval.':'Your account is not active. Contact the admin.');
  const access_token=await this.jwt.signAsync({sub:u.id,version:u.session_version},{secret:this.secret,algorithm:'HS256',issuer:'matchday-club',audience:'matchday-api',expiresIn:3600});
  return {access_token,expires_in:3600,user:safeUser(u)};
 }
 async validate(token:string){
  try{const p=await this.jwt.verifyAsync(token,{secret:this.secret,algorithms:['HS256'],issuer:'matchday-club',audience:'matchday-api'});
   if(!Number.isInteger(p.sub)||!Number.isInteger(p.version)||!Number.isInteger(p.exp))throw new Error();
   const [u]=await this.db.query('SELECT * FROM users WHERE id=$1',[p.sub]);
   if(!u||u.status!=='active'||u.session_version!==p.version)throw new Error();return safeUser(u);
  }catch{throw new UnauthorizedException('Session expired or account inactive. Please sign in again.');}
 }
}
@Injectable()
export class Guard implements CanActivate {
 constructor(private reflector:Reflector,private auth:Auth){}
 async canActivate(ctx:ExecutionContext){
  if(this.reflector.getAllAndOverride('public',[ctx.getHandler(),ctx.getClass()]))return true;
  const req=ctx.switchToHttp().getRequest();const m=/^Bearer ([^\s]+)$/i.exec(req.headers.authorization||'');
  if(!m)throw new UnauthorizedException('Please sign in');req.user=await this.auth.validate(m[1]);
  if(this.reflector.getAllAndOverride('admin',[ctx.getHandler(),ctx.getClass()])&&req.user.role!=='admin')throw new ForbiddenException('Admin access required');return true;
 }
}
