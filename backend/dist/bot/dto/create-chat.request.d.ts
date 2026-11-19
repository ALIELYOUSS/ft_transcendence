export declare class ChatMessageDto {
    role: 'user' | 'model';
    content: string;
}
export declare class CreateChat {
    messages: ChatMessageDto[];
}
