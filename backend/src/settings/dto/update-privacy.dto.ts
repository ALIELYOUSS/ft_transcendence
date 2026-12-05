import { IsBoolean, IsEnum, ValidateIf} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ProfileVisibility } from '@prisma/client';

export class UpdatePrivacyDto
{
    @ApiPropertyOptional({ enum: ProfileVisibility, example: ProfileVisibility.EVERYONE})
    @ValidateIf((_, value) => value !== undefined)
    @IsEnum(ProfileVisibility)
    profileVisibility?: ProfileVisibility


    @ApiPropertyOptional({ example: true })
    @ValidateIf((_, value) => value !== undefined)
    @IsBoolean()
    showOnlineStatus?: boolean
}