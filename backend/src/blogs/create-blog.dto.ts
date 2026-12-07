import { IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class CreateBlogDto{
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    category: string

    @IsString()
    @IsNotEmpty()
    @MaxLength(120)
    title: string

    @IsString()
    @IsNotEmpty()
    @MaxLength(600)
    body: string
}