import { IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class CreateBlogDto{
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    category: string

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    title: string

    @IsString()
    @IsNotEmpty()
    @MaxLength(1000)
    body: string
}