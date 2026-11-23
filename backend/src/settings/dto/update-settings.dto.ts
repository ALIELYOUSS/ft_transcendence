import { IsBoolean, IsEnum, IsOptional} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export enum ProfileVisibility {
    EVERYONE = 'EVERYONE',
    FOLLOWERS = 'FOLLOWERS',
    PRIVATE = 'PRIVATE',
}

export class UpdateSettingsDto
{
    @ApiPropertyOptional({ enum: ProfileVisibility, example: ProfileVisibility.EVERYONE})
    @IsOptional()
    @IsEnum(ProfileVisibility)
    profileVisibility?: ProfileVisibility

    @ApiPropertyOptional({ example: true })
    @IsOptional()
    @IsBoolean()
    showOnlineStatus?: boolean

    @ApiPropertyOptional({ example: true })
    @IsOptional()
    @IsBoolean()
    slotNotifications?: boolean

    @ApiPropertyOptional({ example: true })
    @IsOptional()
    @IsBoolean()
    messageNotifications?: boolean
}