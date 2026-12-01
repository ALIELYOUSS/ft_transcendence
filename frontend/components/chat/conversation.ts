
export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export interface Participant {
  id: string;
  username: string;
  isOnline: boolean;
}

export interface Chat {
  id: string;
  title: string;
  isActive: boolean;
  participants: Participant[];
  messages: Message[];
  lastMessage: string;
  time: string;
  unread: number;
}
