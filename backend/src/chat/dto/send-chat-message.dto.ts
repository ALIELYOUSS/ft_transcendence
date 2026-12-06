import { IsString, IsUUID, MaxLength, IsOptional, IsArray, ArrayMaxSize, } from 'class-validator';

export class SendChatMessageDto {
  @IsUUID()
  chatId: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  content?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  attachmentIds?: string[];
}