import { Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

const CODE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

export class CreateServiceTypeDto {
  @IsString()
  @Length(1, 120)
  name!: string;

  @IsString()
  @Matches(CODE)
  @Length(2, 64)
  code!: string;

  @IsInt()
  @Min(15)
  @Max(480)
  defaultDurationMinutes!: number;
}

export class UpdateServiceTypeDto {
  @IsInt()
  @Min(0)
  expectedVersion!: number;

  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(480)
  defaultDurationMinutes?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CreateCustomerDto {
  @IsIn(["PERSON", "BUSINESS"])
  type!: "PERSON" | "BUSINESS";

  @IsString()
  @Length(1, 180)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(320)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateCustomerDto {
  @IsInt()
  @Min(0)
  expectedVersion!: number;

  @IsOptional()
  @IsString()
  @Length(1, 180)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(320)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class CreateAddressDto {
  @IsString()
  @Length(1, 80)
  label!: string;

  @IsString()
  @Length(1, 255)
  addressLine!: string;

  @IsString()
  @Length(1, 120)
  city!: string;

  @IsString()
  @Length(2, 2)
  countryCode!: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @Matches(/^-?\d{1,3}(\.\d{1,6})?$/)
  lat?: string;

  @IsOptional()
  @IsString()
  @Matches(/^-?\d{1,3}(\.\d{1,6})?$/)
  lng?: string;
}

export class CreateDeviceDto {
  @IsOptional()
  @IsString()
  @Length(36, 36)
  addressId?: string;

  @IsString()
  @Length(36, 36)
  serviceTypeId!: string;

  @IsString()
  @Length(1, 100)
  brand!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  serialNumber?: string;

  @IsOptional()
  @IsISO8601()
  installedOn?: string;

  @IsOptional()
  @IsISO8601()
  warrantyUntil?: string;
}

export class CreateConsentDto {
  @IsString()
  @Length(1, 64)
  channel!: string;

  @IsString()
  @Length(1, 64)
  purpose!: string;

  @IsIn(["GRANTED", "REVOKED"])
  status!: "GRANTED" | "REVOKED";

  @IsString()
  @Length(1, 64)
  source!: string;

  @IsString()
  @Length(1, 32)
  textVersion!: string;

  @IsISO8601()
  occurredAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  evidenceRef?: string;
}

export class CreateRequestDto {
  @IsOptional()
  @IsString()
  @Length(36, 36)
  customerId?: string;

  @IsOptional()
  @IsString()
  @Length(36, 36)
  addressId?: string;

  @IsOptional()
  @IsString()
  @Length(36, 36)
  deviceId?: string;

  @IsOptional()
  @IsString()
  @Length(36, 36)
  serviceTypeId?: string;

  @IsIn(["PHONE", "WEB", "COUNTER"])
  source!: "PHONE" | "WEB" | "COUNTER";

  @IsString()
  @Length(1, 4000)
  description!: string;

  @IsOptional()
  @IsIn(["NEW", "READY"])
  state?: "NEW" | "READY";

  @IsOptional()
  @IsString()
  @MaxLength(120)
  sourceRef?: string;
}

export class TransitionRequestDto {
  @IsInt()
  @Min(0)
  expectedVersion!: number;

  @IsIn(["NEW", "NEEDS_INFO", "READY", "REJECTED"])
  to!: "NEW" | "NEEDS_INFO" | "READY" | "REJECTED";
}
