import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ChatMessageDto {
  role: 'user' | 'model';
  content: string;
}

export class CreateChat {
  @IsString()
  @MaxLength(1000)
  message: string;

  @IsOptional()
  @IsUUID()
  conversationId?: string;
}
