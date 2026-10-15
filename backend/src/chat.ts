import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpException, NotFoundException, Param, ParseIntPipe, Post, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { rename, stat, unlink } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { CloudStorage } from './storage';
import { Db } from './db';

const exec = promisify(execFile);
const uploadDir = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
mkdirSync(uploadDir, { recursive: true });

const DOCS: Record<string, string> = {
  pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};
const fullName = (f: { originalname: string }) =>
  Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/[\\/:*?"<>|\r\n]/g, '_');
const cleanName = (f: { originalname: string }) => fullName(f).slice(-120);
const kindOf = (f: { originalname: string; mimetype: string }) => {
  const ext = extname(fullName(f)).slice(1).toLowerCase();
  if (DOCS[ext]) return 'doc';
  if (['image/jpeg', 'image/png', 'image/webp'].includes(f.mimetype)) return 'image';
  if (f.mimetype === 'video/mp4') return 'video';
  return '';
};

@Controller('chat')
export class ChatController {
  private sent = new Map<number, number[]>();
  constructor(private db: Db, private storage: CloudStorage) {}

  private throttle(uid: number) {
    const now = Date.now();
    const list = (this.sent.get(uid) || []).filter(t => now - t < 60000);
    if (list.length >= 20) throw new HttpException('You are sending messages too fast. Wait a moment.', 429);
    list.push(now);
    this.sent.set(uid, list);
  }

  @Get()
  async list() {
    return this.db.query(
      `SELECT * FROM (
         SELECT c.id, c.user_id, u.name, (u.avatar_name IS NOT NULL) AS has_avatar, c.body, c.attachment_mime, c.attachment_original, c.attachment_size, c.created_at
         FROM chat_messages c JOIN users u ON u.id = c.user_id
         WHERE c.deleted_at IS NULL ORDER BY c.id DESC LIMIT 150
       ) t ORDER BY id ASC`
    );
  }

  @Post()
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({ destination: uploadDir, filename: (_req, _file, cb) => cb(null, randomUUID() + '.tmp') }),
    limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 2 },
    fileFilter: (_req, file, cb) => {
      if (!kindOf(file)) return cb(new BadRequestException('This file type is not allowed. Use photos, MP4 videos, PDF, Word, Excel, PowerPoint, CSV or text files.'), false);
      cb(null, true);
    }
  }))
  async send(@UploadedFile() file: Express.Multer.File | undefined, @Body() raw: any, @Req() req: any) {
    let finalPath = '';
    let cloudName = '';
    try {
      const text = String(raw?.body ?? '').trim();
      if (text.length > 2000) throw new BadRequestException('Message is too long (2000 characters max).');
      if (!text && !file) throw new BadRequestException('Type a message or attach a file.');
      this.throttle(req.user.id);

      let att: { name: string; mime: string; original: string; size: number } | null = null;
      if (file) {
        const kind = kindOf(file);
        const original = cleanName(file);
        let name: string;
        let mime: string;
        if (kind === 'image') {
          if (file.size > 10 * 1024 * 1024) throw new BadRequestException('Photos must be 10 MB or smaller.');
          name = 'chat/' + randomUUID() + '.webp';
          mime = 'image/webp';
          finalPath = join(uploadDir, randomUUID() + '.webp');
          try {
            await sharp(file.path, { limitInputPixels: 25000000 }).rotate()
              .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(finalPath);
          } catch { throw new BadRequestException('Invalid image or image exceeds 25 megapixels.'); }
        } else if (kind === 'video') {
          let data: any;
          try {
            const r = await exec('ffprobe', ['-v', 'error', '-show_entries', 'format=format_name,duration:stream=codec_type,codec_name', '-of', 'json', file.path], { timeout: 15000, maxBuffer: 65536 });
            data = JSON.parse(r.stdout);
          } catch { throw new BadRequestException('Invalid MP4 video.'); }
          const video = data.streams?.find((s: any) => s.codec_type === 'video');
          const dur = Number(data.format?.duration);
          if (!data.format?.format_name?.includes('mp4') || video?.codec_name !== 'h264' || !(dur > 0) || dur > 120)
            throw new BadRequestException('Use an H.264 MP4 video of up to 2 minutes.');
          name = 'chat/' + randomUUID() + '.mp4';
          mime = 'video/mp4';
          finalPath = join(uploadDir, randomUUID() + '.mp4');
          await rename(file.path, finalPath);
        } else {
          const ext = extname(fullName(file)).slice(1).toLowerCase();
          name = 'chat/' + randomUUID() + '.' + ext;
          mime = DOCS[ext];
          finalPath = file.path;
        }
        const size = (await stat(finalPath)).size;
        const usage = Number((await this.db.query(
          'SELECT (SELECT COALESCE(sum(size),0) FROM media WHERE deleted_at IS NULL) + (SELECT COALESCE(sum(attachment_size),0) FROM chat_messages WHERE deleted_at IS NULL) AS bytes'
        ))[0].bytes);
        if (usage + size > 800 * 1024 * 1024) throw new BadRequestException('Club storage limit reached (800 MB). Delete old uploads before adding more.');
        cloudName = name;
        await this.storage.put(name, finalPath, mime);
        att = { name, mime, original, size };
      }

      const [row] = await this.db.query(
        'INSERT INTO chat_messages(user_id,body,attachment_name,attachment_mime,attachment_original,attachment_size) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
        [req.user.id, text, att?.name ?? null, att?.mime ?? null, att?.original ?? null, att?.size ?? null]
      );
      return { id: row.id };
    } catch (e) {
      if (cloudName) await this.storage.remove(cloudName).catch(() => console.error('Orphan chat upload needs cleanup:', cloudName));
      throw e;
    } finally {
      if (file?.path) await unlink(file.path).catch(() => {});
      if (finalPath) await unlink(finalPath).catch(() => {});
    }
  }

  @Get(':id/file')
  async file(@Param('id', ParseIntPipe) id: number, @Req() req: any, @Res() res: any) {
    const [m] = await this.db.query(
      'SELECT attachment_name, attachment_mime, attachment_original FROM chat_messages WHERE id=$1 AND deleted_at IS NULL AND attachment_name IS NOT NULL', [id]);
    if (!m) throw new NotFoundException('File not found');
    const url = await this.storage.url(m.attachment_name);
    const headers: Record<string, string> = {};
    if (req.headers.range) headers.Range = req.headers.range;
    let result;
    try { result = await fetch(url, { headers, signal: AbortSignal.timeout(120000) }); }
    catch { throw new BadRequestException('File service unavailable. Try again.'); }
    if (![200, 206, 416].includes(result.status) || !result.body) throw new NotFoundException('File unavailable');
    const inline = m.attachment_mime.startsWith('image/') || m.attachment_mime.startsWith('video/');
    res.status(result.status);
    res.set({
      'Content-Type': m.attachment_mime,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': (inline ? 'inline' : 'attachment') + "; filename*=UTF-8''" + encodeURIComponent(m.attachment_original || 'file')
    });
    for (const h of ['content-length', 'content-range', 'accept-ranges']) if (result.headers.has(h)) res.set(h, result.headers.get(h));
    const stream = Readable.fromWeb(result.body as any);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    const [m] = await this.db.query('SELECT * FROM chat_messages WHERE id=$1 AND deleted_at IS NULL', [id]);
    if (!m) throw new NotFoundException('Message not found');
    if (req.user.role !== 'admin' && m.user_id !== req.user.id) throw new ForbiddenException('You can only delete your own messages.');
    if (m.attachment_name) await this.storage.remove(m.attachment_name);
    await this.db.query('UPDATE chat_messages SET deleted_at=now() WHERE id=$1', [id]);
    return { message: 'Message deleted' };
  }
}
