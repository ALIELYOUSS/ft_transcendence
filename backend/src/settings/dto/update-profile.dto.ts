import { IsArray, IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength, ValidateNested,} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
    @ApiPropertyOptional({
        description: '3-20 characters, letters, digits, and underscores only',
        example: 'sbouaa1337',
    })
    @IsOptional()
    @IsString()
    @MinLength(3)
    @MaxLength(20)
    @Matches(/^[a-zA-Z0-9]+$/, {
        message: 'Username must only contain letters, digits',
    })
    username?: string;

    @ApiPropertyOptional({ example: 'Salah Eddine' })
    @IsOptional()
    @IsString()
    @Matches(/^[a-zA-Z]+$/, {
        message: 'First name must only contain letters',
    })
    @MaxLength(30)
    firstname?: string;

    @ApiPropertyOptional({ example: 'Bouaa' })
    @IsOptional()
    @IsString()
    @Matches(/^[a-zA-Z]+$/, {
        message: 'Lastname must only contain letters',
    })
    @MaxLength(30)
    lastname?: string;

    @ApiPropertyOptional({
        example: 'Web developer interested in Linux',
        maxLength: 200,
    })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    bio?: string;

    @ApiPropertyOptional({ example: 'sale, Morocco' })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    location?: string;

    @ApiPropertyOptional({ example: 'https://sbouaa.dev' })
    @IsOptional()
    @IsString()
    @IsUrl( { require_protocol: true,})
    website?: string;

    @ApiPropertyOptional({
        description: 'lists of interests, use isnew: true to create false to keep',
        example: ['Gaming', 'Programming'],
        isArray: true,
        maxItems: 5,
    })
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    @ValidateNested({each: true})
    interests?: string[];

    //avatarUrl
}