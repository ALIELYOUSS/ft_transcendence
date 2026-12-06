import { IsArray, IsOptional, ArrayMinSize, ArrayMaxSize, ArrayUnique, ValidateIf, IsString, IsUrl, Matches, MaxLength, MinLength, } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
    @ApiPropertyOptional({
        description: '3-20 characters, letters, digits, and underscores only',
        example: 'sbouaa1337',
    })
    @IsString()
    @ValidateIf((_, value) => value !== undefined)
    @MinLength(3)
    @MaxLength(20)
    @Matches(/^[a-zA-Z0-9_]+$/, {
        message: 'Username must only contain letters, digits, underscore',
    })
    username?: string;

    @ApiPropertyOptional({ example: 'Salah Eddine' })
    @IsString()
    @ValidateIf((_, value) => value !== undefined)
    @Matches(/^[a-zA-Z]+(?: [a-zA-Z]+)*$/, {
        message: 'First name must only contain letters and single spaces',
    })
    @MaxLength(30)
    firstname?: string;

    @ApiPropertyOptional({ example: 'Bouaa' })
    @IsString()
    @ValidateIf((_, value) => value !== undefined)
    @Matches(/^[a-zA-Z]+(?: [a-zA-Z]+)*$/, {
        message: 'Lastname must only contain letters and single spaces',
    })
    @MaxLength(30)
    lastname?: string;

    @ApiPropertyOptional({
        example: 'Web developer interested in Linux',
        maxLength: 200,
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @MaxLength(200)
    bio?: string;

    @ApiPropertyOptional({ example: 'sale, Morocco' })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    location?: string;

    @ApiPropertyOptional({ example: 'https://sbouaa.dev' })
    @ValidateIf((_, value) => value !== undefined && value !== '')
    @IsString()
    @IsUrl({protocols: ['http', 'https'], require_protocol: true,})
    @MaxLength(200)
    website?: string;

    @ApiPropertyOptional({
        description: 'lists of interests, use isnew: true to create false to keep',
        example: ['Music', 'Cooking', 'Sports'],
        isArray: true,
        minItems: 1,
        maxItems: 5,
    })
    @ValidateIf((_, value) => value !== undefined)
    @IsArray()
    @ArrayMinSize(1, {message: 'select at least one interest'})
    @ArrayMaxSize(5, {message: 'select at most five interests'})
    @MaxLength(50, { each: true })
    @Matches(/\S/, { each: true, message: 'interest names cannot be empty'})
    @ArrayUnique({message: 'interests must be unique'})
    @IsString({each : true})
    interests?: string[];

}