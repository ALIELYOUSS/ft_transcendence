"use client";

import { createContext, useContext } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Message } from "./conversation";

type ChatContextType = {
  selectedChat: string | null;
  goBackToChats: () => void;
  messagesByChat: Record<string, Message[]>;
  setMessagesByChat: Dispatch<
    SetStateAction<Record<string, Message[]>>
  >;
};

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: ChatContextType;
}) {
  return (
    <ChatContext.Provider value={value}>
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

