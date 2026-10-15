import 'reflect-metadata';
import 'dotenv/config';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Module, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { CloudStorage } from './storage';
import { Db } from './db';
import { Auth, Guard } from './auth';
import { AuthController, ClubController, MediaController } from './controllers';
import { ChatController } from './chat';
import { AvatarController } from './avatar';
@Catch()
class Errors implements ExceptionFilter {
 catch(e:any,host:ArgumentsHost){const res=host.switchToHttp().getResponse();
  if(e instanceof HttpException)return res.status(e.getStatus()).json(e.getResponse());
  if(e.code==='23505')return res.status(409).json({message:'This email or name is already in use.'});
  if(['23503','23514','22007','22008','22003','22P02'].includes(e.code))return res.status(400).json({message:'Invalid record or related item.'});
  console.error('API error',e.code||e.name);return res.status(500).json({message:'Unexpected server error. Please try again.'});
 }
}
@Module({imports:[JwtModule.register({})],  controllers:[AuthController,ClubController,MediaController,ChatController,AvatarController],providers:[Db,CloudStorage,Auth,{provide:APP_GUARD,useClass:Guard}]})
class AppModule {}
async function bootstrap(){const app=await NestFactory.create(AppModule);app.setGlobalPrefix('api');app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));app.useGlobalFilters(new Errors());app.enableShutdownHooks();await app.get(Db).initialize();await app.get(Auth).seed();await app.get(CloudStorage).initialize();await app.listen(Number(process.env.PORT||3000),process.env.API_BIND||'127.0.0.1');console.log('Matchday API ready');}
bootstrap().catch(e=>{console.error(e.message);process.exit(1)});
