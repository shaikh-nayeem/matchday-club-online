import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Patch, Post, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir, rename, stat, unlink } from 'node:fs/promises';
import { createReadStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { Readable } from 'node:stream';
import { CloudStorage } from './storage';
import { Db } from './db';
import { Admin, Auth, checkPassword, hashPassword, Public, safeUser } from './auth';
import * as D from './dto';
const exec=promisify(execFile);
const uploadDir=process.env.UPLOAD_DIR||join(process.cwd(),'uploads');mkdirSync(uploadDir,{recursive:true});
const found=(rows:any[])=>{if(!rows.length)throw new NotFoundException('Record not found');return rows[0];};
@Controller('auth')
export class AuthController {
 constructor(private db:Db,private auth:Auth){}
 @Public() @Post('login') @HttpCode(200) login(@Body() d:D.LoginDto,@Req() req:any){return this.auth.login(d.email,d.password,req.ip);}
 @Public() @Post('register') async register(@Body() d:D.RegisterDto,@Req() req:any){
  this.auth.rate(req.ip);const [settings]=await this.db.query('SELECT * FROM settings WHERE id=1');if(!settings.registration_open)throw new ForbiddenException('Registration is closed. Contact the admin.');
  const hash=await hashPassword(d.password);await this.db.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3)',[d.name.trim(),d.email.trim().toLowerCase(),hash]);
  return {message:'Account created. Ask your admin to approve your membership before signing in.'};
 }
 @Get('me') me(@Req() req:any){return req.user;}
 @Patch('profile') async profile(@Body() d:D.ProfileDto,@Req() req:any){return safeUser(found(await this.db.query('UPDATE users SET name=$1,bio=$2 WHERE id=$3 RETURNING *',[d.name.trim(),d.bio,req.user.id])));}
 @Post('password') async password(@Body() d:D.PasswordDto,@Req() req:any){
  const hash=await hashPassword(d.newPassword);
  return this.db.transaction(async c=>{const u=found((await c.query('SELECT * FROM users WHERE id=$1',[req.user.id])).rows);if(!(await checkPassword(d.currentPassword,u.password_hash)))throw new BadRequestException('Current password is incorrect');await c.query('UPDATE users SET password_hash=$1,session_version=session_version+1 WHERE id=$2',[hash,u.id]);return {message:'Password changed. Please sign in again.'};});
 }
 @Post('logout') @HttpCode(200) async logout(@Req() req:any){await this.db.query('UPDATE users SET session_version=session_version+1 WHERE id=$1',[req.user.id]);return {message:'All sessions signed out'};}
}
@Controller()
export class ClubController {
 constructor(private db:Db){}
 // Admin may change anything. A member may only change items they created.
 private async mayManage(table:'sports'|'teams'|'matches'|'announcements',id:number,req:any){
  if(req.user.role==='admin')return;
  const col=table==='announcements'?'author_id':'created_by';
  const [r]=await this.db.query(`SELECT ${col} AS owner FROM ${table} WHERE id=$1`,[id]);
  if(!r||r.owner!==req.user.id)throw new ForbiddenException('You can only change items you added. Ask the admin for help.');
 }
 @Public() @Get('health') health(){return {status:'ok'};}
 @Public() @Get('club') async club(){return found(await this.db.query('SELECT * FROM settings WHERE id=1'));}
 @Admin() @Patch('club') async updateClub(@Body() d:D.SettingsDto){return found(await this.db.query('UPDATE settings SET club_name=$1,tagline=$2,registration_open=$3 WHERE id=1 RETURNING *',[d.club_name.trim(),d.tagline,d.registration_open]));}
 @Get('dashboard') async dashboard(@Req() req:any){
  const admin=req.user.role==='admin';
  const [club,sports,teams,matches,announcements,media,members,attendance,roster]=await Promise.all([
   this.db.query('SELECT * FROM settings WHERE id=1'),this.db.query('SELECT * FROM sports ORDER BY id'),
   this.db.query('SELECT t.*,s.name AS sport_name,s.scoring FROM teams t JOIN sports s ON s.id=t.sport_id WHERE t.deleted_at IS NULL ORDER BY t.name'),
   this.db.query('SELECT m.*,s.name AS sport_name,s.scoring,h.name AS home_name,a.name AS away_name FROM matches m JOIN sports s ON s.id=m.sport_id JOIN teams h ON h.id=m.home_team_id JOIN teams a ON a.id=m.away_team_id WHERE m.deleted_at IS NULL ORDER BY m.starts_at DESC'),
   this.db.query('SELECT a.*,u.name AS author FROM announcements a JOIN users u ON u.id=a.author_id WHERE a.deleted_at IS NULL ORDER BY a.created_at DESC'),
   this.db.query('SELECT m.id,m.owner_id,m.match_id,m.caption,m.mime,m.size,m.created_at,u.name AS owner_name FROM media m JOIN users u ON u.id=m.owner_id WHERE m.deleted_at IS NULL ORDER BY m.created_at DESC'),
   admin?this.db.query('SELECT id,name,email,role,status,bio,created_at FROM users ORDER BY created_at DESC'):this.db.query("SELECT id,name,bio FROM users WHERE status='active' ORDER BY name"),
   this.db.query("SELECT a.* FROM attendance a JOIN users u ON u.id=a.user_id WHERE u.status='active'"),
   this.db.query("SELECT tm.* FROM team_members tm JOIN users u ON u.id=tm.user_id WHERE u.status='active'")
  ]);
  return {club:club[0],sports,teams,matches,announcements,media,members,attendance,roster,user:req.user};
 }
 @Admin() @Patch('members/:id') async member(@Param('id',ParseIntPipe) id:number,@Body() d:D.MemberDto){
  return this.db.transaction(async c=>{const u=found((await c.query('SELECT * FROM users WHERE id=$1',[id])).rows);if(u.role==='admin')throw new ForbiddenException('Edit your admin profile from My profile.');return safeUser(found((await c.query('UPDATE users SET name=$1,email=$2,bio=$3,status=$4,session_version=session_version+1 WHERE id=$5 RETURNING *',[d.name.trim(),d.email.trim().toLowerCase(),d.bio,d.status,id])).rows));});
 }
 @Admin() @Delete('members/:id') async removeMember(@Param('id',ParseIntPipe) id:number){
  return this.db.transaction(async c=>{const u=found((await c.query('SELECT * FROM users WHERE id=$1',[id])).rows);if(u.role==='admin')throw new ForbiddenException('The admin account cannot be removed.');await c.query("UPDATE users SET status='removed',session_version=session_version+1 WHERE id=$1",[id]);return {message:'Member removed. Login disabled; past records preserved.'};});
 }
 @Admin() @Post('members/:id/password') async reset(@Param('id',ParseIntPipe) id:number,@Body() d:D.ResetPasswordDto){
  const hash=await hashPassword(d.password);return this.db.transaction(async c=>{const u=found((await c.query('SELECT * FROM users WHERE id=$1',[id])).rows);if(u.role==='admin')throw new ForbiddenException('Use My profile to change your own password.');await c.query('UPDATE users SET password_hash=$1,session_version=session_version+1 WHERE id=$2',[hash,id]);return {message:'Password reset. Existing sessions invalidated.'};});
 }
 @Post('sports') async sport(@Body() d:D.SportDto,@Req() req:any){return found(await this.db.query('INSERT INTO sports(name,scoring,active,created_by) VALUES($1,$2,$3,$4) RETURNING *',[d.name.trim(),d.scoring,d.active,req.user.id]));}
 @Admin() @Patch('sports/:id') async editSport(@Param('id',ParseIntPipe) id:number,@Body() d:D.SportDto){return found(await this.db.query('UPDATE sports SET name=$1,scoring=$2,active=$3 WHERE id=$4 RETURNING *',[d.name.trim(),d.scoring,d.active,id]));}
 @Post('teams') createTeam(@Body() d:D.TeamDto,@Req() req:any){return this.saveTeam(d,undefined,req.user.id);}
 @Patch('teams/:id') async editTeam(@Param('id',ParseIntPipe) id:number,@Body() d:D.TeamDto,@Req() req:any){await this.mayManage('teams',id,req);return this.saveTeam(d,id,req.user.id);}
 private saveTeam(d:D.TeamDto,id?:number,uid?:number){return this.db.transaction(async c=>{
  if(!(await c.query('SELECT id FROM sports WHERE id=$1 AND active=true',[d.sport_id])).rows.length)throw new BadRequestException('Choose an active sport.');
  if(id){const old=found((await c.query('SELECT * FROM teams WHERE id=$1 AND deleted_at IS NULL',[id])).rows);if(old.sport_id!==d.sport_id&&(await c.query('SELECT id FROM matches WHERE home_team_id=$1 OR away_team_id=$1',[id])).rows.length)throw new ConflictException('A team with match history cannot change sport.');return found((await c.query('UPDATE teams SET name=$1,sport_id=$2,description=$3 WHERE id=$4 RETURNING *',[d.name.trim(),d.sport_id,d.description,id])).rows);}
  return found((await c.query('INSERT INTO teams(name,sport_id,description,created_by) VALUES($1,$2,$3,$4) RETURNING *',[d.name.trim(),d.sport_id,d.description,uid])).rows);
 });}
 @Delete('teams/:id') async removeTeam(@Param('id',ParseIntPipe) id:number,@Req() req:any){await this.mayManage('teams',id,req);return this.db.transaction(async c=>{
  if((await c.query("SELECT id FROM matches WHERE deleted_at IS NULL AND status IN ('scheduled','live','postponed') AND (home_team_id=$1 OR away_team_id=$1)",[id])).rows.length)throw new ConflictException('Cancel or complete this team’s scheduled matches first.');
  return found((await c.query('UPDATE teams SET deleted_at=now() WHERE id=$1 AND deleted_at IS NULL RETURNING *',[id])).rows);
 });}
 @Post('teams/:id/members') async addMember(@Param('id',ParseIntPipe) id:number,@Body() d:D.TeamMemberDto,@Req() req:any){await this.mayManage('teams',id,req);return this.db.transaction(async c=>{
  found((await c.query('SELECT id FROM teams WHERE id=$1 AND deleted_at IS NULL',[id])).rows);
  if(!(await c.query("SELECT id FROM users WHERE id=$1 AND status='active'",[d.user_id])).rows.length)throw new BadRequestException('Choose an active member.');
  await c.query('INSERT INTO team_members(team_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,d.user_id]);return {message:'Member added to team'};
 });}
 @Delete('teams/:id/members/:userId') async removeTeamMember(@Param('id',ParseIntPipe) id:number,@Param('userId',ParseIntPipe) uid:number,@Req() req:any){await this.mayManage('teams',id,req);await this.db.query('DELETE FROM team_members WHERE team_id=$1 AND user_id=$2',[id,uid]);return {message:'Member removed from team'};}
 @Post('matches') createMatch(@Body() d:D.MatchDto,@Req() req:any){return this.saveMatch(d,undefined,req.user.id);}
 @Patch('matches/:id') async editMatch(@Param('id',ParseIntPipe) id:number,@Body() d:D.MatchDto,@Req() req:any){await this.mayManage('matches',id,req);return this.saveMatch(d,id,req.user.id);}
 private saveMatch(d:D.MatchDto,id?:number,uid?:number){return this.db.transaction(async c=>{
  if(d.home_team_id===d.away_team_id)throw new BadRequestException('Choose two different teams.');
  if(!(await c.query('SELECT id FROM sports WHERE id=$1 AND active=true',[d.sport_id])).rows.length)throw new BadRequestException('Choose an active sport.');
  if((await c.query('SELECT id FROM teams WHERE id=ANY($1::int[]) AND sport_id=$2 AND deleted_at IS NULL',[[d.home_team_id,d.away_team_id],d.sport_id])).rows.length!==2)throw new BadRequestException('Both teams must be active and belong to the selected sport.');
  if(d.status==='completed'&&(!d.home_score.trim()||!d.away_score.trim()))throw new BadRequestException('Enter both scores before completing a match.');
  const values=[d.sport_id,d.home_team_id,d.away_team_id,d.starts_at,d.venue.trim(),d.format,d.status,d.home_score,d.away_score,d.notes];
  if(id)return found((await c.query('UPDATE matches SET sport_id=$1,home_team_id=$2,away_team_id=$3,starts_at=$4,venue=$5,format=$6,status=$7,home_score=$8,away_score=$9,notes=$10 WHERE id=$11 AND deleted_at IS NULL RETURNING *',[...values,id])).rows);
  return found((await c.query('INSERT INTO matches(sport_id,home_team_id,away_team_id,starts_at,venue,format,status,home_score,away_score,notes,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *',[...values,uid])).rows);
 });}
 @Delete('matches/:id') async removeMatch(@Param('id',ParseIntPipe) id:number,@Req() req:any){await this.mayManage('matches',id,req);return found(await this.db.query('UPDATE matches SET deleted_at=now() WHERE id=$1 AND deleted_at IS NULL RETURNING *',[id]));}
 @Post('matches/:id/attendance') attendance(@Param('id',ParseIntPipe) id:number,@Body() d:D.AttendanceDto,@Req() req:any){return this.db.transaction(async c=>{
  const m=found((await c.query('SELECT * FROM matches WHERE id=$1 AND deleted_at IS NULL',[id])).rows);if(!['scheduled','postponed'].includes(m.status))throw new BadRequestException('Attendance is closed for this match.');
  return found((await c.query('INSERT INTO attendance(match_id,user_id,answer) VALUES($1,$2,$3) ON CONFLICT(match_id,user_id) DO UPDATE SET answer=EXCLUDED.answer RETURNING *',[id,req.user.id,d.answer])).rows);
 });}
 @Post('announcements') async announce(@Body() d:D.AnnouncementDto,@Req() req:any){return found(await this.db.query('INSERT INTO announcements(title,body,author_id) VALUES($1,$2,$3) RETURNING *',[d.title.trim(),d.body,req.user.id]));}
 @Patch('announcements/:id') async editAnnouncement(@Param('id',ParseIntPipe) id:number,@Body() d:D.AnnouncementDto,@Req() req:any){await this.mayManage('announcements',id,req);return found(await this.db.query('UPDATE announcements SET title=$1,body=$2 WHERE id=$3 AND deleted_at IS NULL RETURNING *',[d.title.trim(),d.body,id]));}
 @Delete('announcements/:id') async removeAnnouncement(@Param('id',ParseIntPipe) id:number,@Req() req:any){await this.mayManage('announcements',id,req);return found(await this.db.query('UPDATE announcements SET deleted_at=now() WHERE id=$1 AND deleted_at IS NULL RETURNING *',[id]));}
}
@Controller('media')
export class MediaController {
 constructor(private db:Db,private storage:CloudStorage){}
 @Post() @UseInterceptors(FileInterceptor('file',{storage:diskStorage({destination:uploadDir,filename:(_req,_file,cb)=>cb(null,randomUUID()+'.tmp')}),limits:{fileSize:25*1024*1024,files:1,fields:2},fileFilter:(_req,file,cb)=>{if(!['image/jpeg','image/png','image/webp','video/mp4'].includes(file.mimetype))return cb(new BadRequestException('Use JPG, PNG, WebP or MP4.'),false);cb(null,true);}}))
 async upload(@UploadedFile() file:Express.Multer.File,@Body() raw:any,@Req() req:any){
  if(!file)throw new BadRequestException('Choose a photo or MP4 video.');
  let finalPath='',cloudName='';
  try{
   // Validate after Multer writes the file so every rejection can clean it up.
   const {plainToInstance}=await import('class-transformer');const {validate}=await import('class-validator');const d=plainToInstance(D.MediaDto,raw);
   if((await validate(d,{whitelist:true,forbidNonWhitelisted:true})).length)throw new BadRequestException('Provide a caption (1–180 characters) and an optional valid match ID.');
   if(d.match_id&&!((await this.db.query('SELECT id FROM matches WHERE id=$1 AND deleted_at IS NULL',[Number(d.match_id)])).length))throw new BadRequestException('Match not found.');
   let filename,mime;
   if(file.mimetype.startsWith('image/')){
    if(file.size>10*1024*1024)throw new BadRequestException('Photos must be 10 MB or smaller.');
    filename=randomUUID()+'.webp';mime='image/webp';finalPath=join(uploadDir,filename);
    try{await sharp(file.path,{limitInputPixels:25000000}).rotate().resize(2400,2400,{fit:'inside',withoutEnlargement:true}).webp({quality:85}).toFile(finalPath);}catch{throw new BadRequestException('Invalid image or image exceeds 25 megapixels.');}
   }else{
    let data;try{const r=await exec('ffprobe',['-v','error','-show_entries','format=format_name,duration:stream=codec_type,codec_name','-of','json',file.path],{timeout:15000,maxBuffer:65536});data=JSON.parse(r.stdout);}catch{throw new BadRequestException('Invalid MP4 video.');}
    const video=data.streams?.find((s:any)=>s.codec_type==='video');
    if(!data.format?.format_name?.includes('mp4')||video?.codec_name!=='h264'||Number(data.format.duration)>120||!(Number(data.format.duration)>0))throw new BadRequestException('Use an H.264 MP4 video, up to 5 minutes and 25 MB.');
    filename=randomUUID()+'.mp4';mime='video/mp4';finalPath=join(uploadDir,filename);await rename(file.path,finalPath);
   }
   const size=(await stat(finalPath)).size;
   return await this.db.transaction(async c=>{
    const usage=Number((await c.query('SELECT COALESCE(sum(size),0) AS bytes FROM media WHERE deleted_at IS NULL')).rows[0].bytes);
    if(usage+size>800*1024*1024)throw new BadRequestException('Club storage limit reached (800 MB). Delete old uploads before adding more.');
    cloudName=filename;await this.storage.put(filename,finalPath,mime);
    return found((await c.query('INSERT INTO media(owner_id,match_id,caption,filename,mime,size) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,owner_id,match_id,caption,mime,size,created_at',[req.user.id,d.match_id?Number(d.match_id):null,d.caption.trim(),filename,mime,size])).rows);
   });
  }catch(e){if(cloudName)await this.storage.remove(cloudName).catch(()=>console.error('Orphan upload needs cleanup:',cloudName));throw e;}finally{await unlink(file.path).catch(()=>{});if(finalPath)await unlink(finalPath).catch(()=>{});}
 }
 @Patch(':id') async edit(@Param('id',ParseIntPipe) id:number,@Body() d:D.MediaEditDto,@Req() req:any){const m=found(await this.db.query('SELECT * FROM media WHERE id=$1 AND deleted_at IS NULL',[id]));if(req.user.role!=='admin'&&m.owner_id!==req.user.id)throw new ForbiddenException('Only the uploader or admin can edit this item');return found(await this.db.query('UPDATE media SET caption=$1 WHERE id=$2 RETURNING id,caption',[d.caption.trim(),id]));}
 @Delete(':id') async remove(@Param('id',ParseIntPipe) id:number,@Req() req:any){return this.db.transaction(async c=>{
  const m=found((await c.query('SELECT * FROM media WHERE id=$1 AND deleted_at IS NULL',[id])).rows);
  if(req.user.role!=='admin'&&m.owner_id!==req.user.id)throw new ForbiddenException('Only the uploader or admin can delete this item');
  await this.storage.remove(m.filename);await c.query('UPDATE media SET deleted_at=now() WHERE id=$1',[id]);return {message:'Media permanently removed from cloud storage'};
 });}
 @Get(':id/file') async file(@Param('id',ParseIntPipe) id:number,@Req() req:any,@Res() res:any){
  const m=found(await this.db.query('SELECT * FROM media WHERE id=$1 AND deleted_at IS NULL',[id]));
  const url=await this.storage.url(m.filename);
  const headers:Record<string,string>={};if(req.headers.range)headers.Range=req.headers.range;
  let result;try{result=await fetch(url,{headers,signal:AbortSignal.timeout(120000)});}catch{throw new BadRequestException('Media service unavailable. Try again.');}
  if(![200,206,416].includes(result.status)||!result.body)throw new NotFoundException('Media file unavailable');
  res.status(result.status);res.set({'Content-Type':m.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
  for(const h of ['content-length','content-range','accept-ranges'])if(result.headers.has(h))res.set(h,result.headers.get(h));
  const stream=Readable.fromWeb(result.body as any);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
 }
}
