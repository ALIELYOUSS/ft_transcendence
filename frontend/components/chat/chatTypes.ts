export type Message = {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  createdAt: string;
};

export const CHATBOT_ID = "wemeet-assistant";