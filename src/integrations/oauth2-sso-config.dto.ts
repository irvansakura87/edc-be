import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

const claimPathPattern = /^[A-Za-z0-9_$-]+(?:\.[A-Za-z0-9_$-]+)*$/;

export class OAuth2SsoConfigDto {
  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(2048)
  authorizationUrl!: string;

  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(2048)
  tokenUrl!: string;

  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(2048)
  userInfoUrl!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  clientId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4096)
  clientSecret?: string;

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  scopes!: string[];

  @IsString()
  @Matches(claimPathPattern)
  @MaxLength(120)
  emailClaim!: string;

  @IsString()
  @Matches(claimPathPattern)
  @MaxLength(120)
  emailVerifiedClaim!: string;

  @IsString()
  @Matches(claimPathPattern)
  @MaxLength(120)
  nameClaim!: string;
}
