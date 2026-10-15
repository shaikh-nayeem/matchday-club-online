import { BadRequestException, Controller, Get, NotFoundException, Param, ParseIntPipe, Post, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { CloudStorage } from './storage';
import { Db } from './db';

const uploadDir = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
mkdirSync(uploadDir, { recursive: true });

@Controller('avatars')
export class AvatarController {
  constructor(private db: Db, private storage: CloudStorage) {}

  @Post()
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({ destination: uploadDir, filename: (_req, _file, cb) => cb(null, randomUUID() + '.tmp') }),
    limits: { fileSize: 15 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype))
        return cb(new BadRequestException('Use a JPG, PNG or WebP photo.'), false);
      cb(null, true);
    }
  }))
  async upload(@UploadedFile() file: Express.Multer.File | undefined, @Req() req: any) {
    if (!file) throw new BadRequestException('Choose a photo.');
    const name = 'avatars/' + randomUUID() + '.webp';
    const out = join(uploadDir, randomUUID() + '.webp');
    let uploaded = false;
    try {
      try {
        await sharp(file.path, { limitInputPixels: 40000000 }).rotate().resize(320, 320, { fit: 'cover' }).webp({ quality: 85 }).toFile(out);
      } catch { throw new BadRequestException('Invalid image. Use a JPG, PNG or WebP photo.'); }
      await this.storage.put(name, out, 'image/webp');
      uploaded = true;
      const [old] = await this.db.query('SELECT avatar_name FROM users WHERE id=$1', [req.user.id]);
      await this.db.query('UPDATE users SET avatar_name=$1 WHERE id=$2', [name, req.user.id]);
      if (old?.avatar_name) await this.storage.remove(old.avatar_name).catch(() => {});
      return { message: 'Profile photo updated' };
    } catch (e) {
      if (uploaded) await this.storage.remove(name).catch(() => {});
      throw e;
    } finally {
      await unlink(file.path).catch(() => {});
      await unlink(out).catch(() => {});
    }
  }

  @Get(':id')
  async get(@Param('id', ParseIntPipe) id: number, @Res() res: any) {
    const [u] = await this.db.query(
      "SELECT avatar_name FROM users WHERE id=$1 AND status='active' AND avatar_name IS NOT NULL", [id]);
    if (!u) throw new NotFoundException('No photo');
    const url = await this.storage.url(u.avatar_name);
    let r;
    try { r = await fetch(url, { signal: AbortSignal.timeout(30000) }); }
    catch { throw new BadRequestException('Photo service unavailable.'); }
    if (r.status !== 200 || !r.body) throw new NotFoundException('No photo');
    res.status(200);
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' });
    const stream = Readable.fromWeb(r.body as any);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }
}
