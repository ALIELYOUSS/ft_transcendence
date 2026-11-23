import { ArrayMaxSize, ArrayUnique, IsNotEmpty, IsArray, IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength,} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
    @ApiPropertyOptional({
        description: '3-20 characters, letters, digits, and underscores only',
        example: 'sbouaa1337',
    })
    @IsOptional()
    @IsNotEmpty()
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
        example: 'Web developer interested in Linux and C/C++',
        maxLength: 200,
    })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    bio?: string;

    @ApiPropertyOptional({ example: 'Khouribga, Morocco' })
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
        description: 'Selected interests. Send an empty array to remove all interests.',
        example: ['Gaming', 'Programming'],
        isArray: true,
        maxItems: 5,
    })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(5)
    @ArrayUnique()
    @IsString({ each: true })
    @MinLength(2, { each: true })
    @MaxLength(30, { each: true })
    interests?: string[];
}