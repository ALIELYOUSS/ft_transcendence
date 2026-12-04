import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

// A 6-digit code from the authenticator app ("123456"),
// or a recovery code ("3f9a1-c07be") where the route accepts one.
export class TwoFactorCodeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code: string;
}
