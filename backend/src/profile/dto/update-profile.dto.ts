import {IsString, MinLength, MaxLength, IsUrl, IsArray, ArrayMinSize, ArrayUnique, ArrayMaxSize, Matches, IsOptional,} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';


export class UpdateProfileDto
{
    @ApiProperty({
        description : '3-20 chars, alphanumeric + undescore',
        example: "sbouaa_1337",
    })
    @IsString()
    @MinLength(3)
    @MaxLength(20)
    @Matches(/^[a-zA-Z0-9_]+$/, {
            message: 'username must only contain letters, digits, and underscores',
    })
    username: string;

    @ApiPropertyOptional({ example: 'Salah Eddine'})
    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(30)
    firstname?: string;

    @ApiPropertyOptional({ example: 'Bouaa'})
    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(30)
    lastname?: string;

    @ApiPropertyOptional({ example: 'max 200 characters'})
    @IsOptional()
    @IsString()
    @MinLength(0)
    @MaxLength(200)
    bio?: string;

    @ApiPropertyOptional({ example: 'Khouribga, Morocco'})
    @IsOptional()
    @IsString()
    @MaxLength(70)
    location?: string;

    @ApiPropertyOptional({ example: 'https://diobrando.dev'})
    @IsOptional()
    @IsUrl({require_protocol: true})
    website?: string;

    @ApiPropertyOptional({
        description: 'Array of interests',
        example: ['gaming', 'photography'],
    })
    @IsArray()
    @ArrayMaxSize(5)
    @ArrayMinSize(1)
    @ArrayUnique()
    @IsString({each: true})
    interests?: string[];
    
}