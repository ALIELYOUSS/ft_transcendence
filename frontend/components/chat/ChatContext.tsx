"use client";

import { createContext, useContext, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Message } from "./chatTypes";

export type ChatSummary = {
  id: string;
  slotId: string | null;
  createdAt: string;
  title: string;
  isActive: boolean;
  currentUserId: string;
  participants: {
    id: string;
    username: string;
    avatarUrl: string | null;
    isOnline?: boolean;
  }[];
  lastMessage: {
    id: string;
    senderId: string;
    content: string | null;
    createdAt: string;
  } | null;
};

type ChatContextType = {
  selectedChat: string | null;
  goBackToChats: () => void;
  chats: ChatSummary[];
  messagesByChat: Record<string, Message[]>;
  setMessagesByChat: Dispatch<SetStateAction<Record<string, Message[]>>>;
  updateChatLastMessage: (chatId: string, message: Message) => void;
  deletedChats: string[];
  setDeletedChats: Dispatch<SetStateAction<string[]>>;
  clearConversation: (chatId: string) => void;
};

type ChatProviderProps = {
  children: React.ReactNode;
  value: Omit<
    ChatContextType,
    "deletedChats" | "setDeletedChats"
  >;
};

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({ children, value }: ChatProviderProps) {
  const [deletedChats, setDeletedChats] = useState<string[]>([]);

  return (
    <ChatContext.Provider
      value={{
        ...value,
        deletedChats,
        setDeletedChats,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);

  if (!context) {
    throw new Error("useChat must be used within a ChatProvider");
  }

  return context;
}


