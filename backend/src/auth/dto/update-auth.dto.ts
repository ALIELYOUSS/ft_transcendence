import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { USERNAME_PATTERN, USERNAME_RULE_MESSAGE } from './username-rules';

// Same limits as Settings > Profile (settings/dto/update-profile.dto.ts), so this route
// cannot store what the profile page refuses. The avatar is not set here: it is only
// set by POST /uploads/image, so it always points to a file we stored ourselves.
export class UpdateAuthDto {
  @IsOptional()
  @IsString()
  @Matches(USERNAME_PATTERN, { message: USERNAME_RULE_MESSAGE })
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  bio?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/\S/, { each: true, message: 'interest names cannot be empty' })
  @MaxLength(50, { each: true })
  interests?: string[];
}
