import { IsEmail, IsIn, IsOptional, IsPhoneNumber, IsString, ValidateIf, } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateAccountDto {
    @ApiPropertyOptional({ example: 'username@gmail.com'})
    @ValidateIf((_, value) => value !== undefined)
    @IsEmail()
    email?: string;

    @ApiPropertyOptional( { example: '+212772225301', nullable: true, })
    @IsOptional()
    @ValidateIf((_, value) => value !==undefined && value !== '' && value !== null)
    @IsString()
    @IsPhoneNumber(undefined, {
        message: 'Phone number must be a valid international phone number',
    })
    phone?: string | null;
}
