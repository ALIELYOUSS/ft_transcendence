import { IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class CreateBlogDto{
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    category: string

    @IsString()
    @IsNotEmpty()
    @MaxLength(70)
    title: string

    @IsString()
    @IsNotEmpty()
    @MaxLength(170)
    body: string
}