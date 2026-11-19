"use client";

import { createContext, useContext } from "react";

type ChatContextType = {
  selectedChat: number | null;
  goBackToChats: () => void;
};

const ChatContext = createContext<ChatContextType | null>(null);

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
    throw new Error("useChat must be used inside ChatProvider");
  }

  return context;
}
