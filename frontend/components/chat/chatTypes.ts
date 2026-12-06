export type MessageAttachment = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
};

export type Message = {
  id: string;
  chatId: string;
  senderId: string;
  content: string | null;
  createdAt: string;
  attachments?: MessageAttachment[];
};

export const CHATBOT_ID = "wemeet-assistant";