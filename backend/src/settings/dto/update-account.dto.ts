import { IsEmail, IsIn, IsOptional, IsPhoneNumber, IsString, ValidateIf, } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateAccountDto {
    @ApiPropertyOptional({ example: 'sbouaa@gmail.com'})
    @IsOptional()
    @IsEmail()
    email?: string;

    @ApiPropertyOptional( { example: '+212772225301'})
    @IsOptional()
    @ValidateIf((_, value) => value !== '' && value !== null)
    @IsString()
    @IsPhoneNumber(undefined, {
        message: 'Phone number must be a valid international phone number',
    })
    phone?: string | null;

    @ApiPropertyOptional( { example: 'English, French, Spanish'})
    @IsOptional()
    @IsString()
    @IsIn (['English', 'French', 'Spanish'])
    language?: 'English' | 'French' | 'Spanish';

}
