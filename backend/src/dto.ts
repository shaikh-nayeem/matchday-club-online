import { IsBoolean, IsEmail, IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator';
export class LoginDto {
 @IsEmail() @MaxLength(180) email!:string;
 @IsString() @MinLength(1) @MaxLength(128) password!:string;
}
export class RegisterDto {
 @IsEmail() @MaxLength(180) email!:string;
 @IsString() @Matches(/\S/) @MaxLength(80) name!:string;
 @IsString() @MinLength(12) @MaxLength(128) password!:string;
}
export class ProfileDto {
 @IsString() @Matches(/\S/) @MaxLength(80) name!:string;
 @IsString() @MaxLength(500) bio!:string;
}
export class PasswordDto {
 @IsString() @MaxLength(128) currentPassword!:string;
 @IsString() @MinLength(12) @MaxLength(128) newPassword!:string;
}
export class MemberDto extends ProfileDto {
 @IsEmail() @MaxLength(180) email!:string;
 @IsIn(['pending','active','suspended']) status!:string;
}
export class ResetPasswordDto { @IsString() @MinLength(12) @MaxLength(128) password!:string; }
export class SportDto {
 @IsString() @Matches(/\S/) @MaxLength(60) name!:string;
 @IsIn(['football','cricket','generic']) scoring!:string;
 @IsBoolean() active!:boolean;
}
export class TeamDto {
 @IsInt() @Min(1) sport_id!:number;
 @IsString() @Matches(/\S/) @MaxLength(80) name!:string;
 @IsString() @MaxLength(500) description!:string;
}
export class TeamMemberDto { @IsInt() @Min(1) user_id!:number; }
export class MatchDto {
 @IsInt() @Min(1) sport_id!:number;
 @IsInt() @Min(1) home_team_id!:number;
 @IsInt() @Min(1) away_team_id!:number;
 @IsISO8601({strict:true}) starts_at!:string;
 @IsString() @Matches(/\S/) @MaxLength(180) venue!:string;
 @IsString() @MaxLength(80) format!:string;
 @IsIn(['scheduled','live','completed','postponed','cancelled']) status!:string;
 @IsString() @MaxLength(60) home_score!:string;
 @IsString() @MaxLength(60) away_score!:string;
 @IsString() @MaxLength(1000) notes!:string;
}
export class AttendanceDto { @IsIn(['going','maybe','not_going']) answer!:string; }
export class AnnouncementDto {
 @IsString() @Matches(/\S/) @MaxLength(140) title!:string;
 @IsString() @Matches(/\S/) @MaxLength(3000) body!:string;
}
export class MediaDto {
 @IsString() @Matches(/\S/) @MaxLength(180) caption!:string;
 @IsOptional() @IsString() @Matches(/^[1-9]\d*$/) match_id?:string;
}
export class MediaEditDto { @IsString() @Matches(/\S/) @MaxLength(180) caption!:string; }
export class SettingsDto {
 @IsString() @Matches(/\S/) @MaxLength(80) club_name!:string;
 @IsString() @MaxLength(180) tagline!:string;
 @IsBoolean() registration_open!:boolean;
}
