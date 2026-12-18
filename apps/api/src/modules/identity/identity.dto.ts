import { IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from "class-validator";

const ROLES = ["OWNER", "MANAGER", "DISPATCHER", "TECHNICIAN", "FINANCE"] as const;

export class RegisterDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @IsString()
  @Length(1, 180)
  displayName!: string;

  @IsString()
  @Length(1, 180)
  tenantName!: string;

  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @Length(3, 64)
  tenantSlug!: string;

  @IsString()
  @Length(1, 64)
  timezone!: string;

  @IsString()
  @Length(2, 16)
  locale!: string;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  defaultCurrency?: string;
}

export class LoginDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class TokenDto {
  @IsString()
  @Length(20, 128)
  token!: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;
}

export class SwitchTenantDto {
  @IsString()
  @Length(36, 36)
  tenantId!: string;
}

export class InviteDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsIn(ROLES)
  role!: (typeof ROLES)[number];
}

export class AcceptInviteDto extends TokenDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @IsString()
  @Length(1, 180)
  displayName!: string;
}

export class ChangeMemberDto {
  @IsOptional()
  @IsIn(ROLES)
  role?: (typeof ROLES)[number];

  @IsOptional()
  @IsIn(["ACTIVE", "DISABLED"])
  status?: "ACTIVE" | "DISABLED";
}

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @Length(1, 180)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  timezone?: string;

  @IsOptional()
  @IsString()
  @Length(2, 16)
  locale?: string;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  defaultCurrency?: string;

  @IsInt()
  expectedVersion!: number;
}
