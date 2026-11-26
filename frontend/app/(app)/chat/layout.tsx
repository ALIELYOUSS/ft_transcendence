"use client";

import { conversations, type Message, } from "../../components/chat/conversation";
import { useState } from "react";
import ChatSidebar from "../../components/chat/chatSidebar";
import { ChatProvider } from "../../components/chat/ChatContext";

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [messagesByChat, setMessagesByChat] = useState<
  Record<string, Message[]>
    >(() =>
      Object.fromEntries(
        conversations.map((chat) => [chat.id, chat.messages])
      )
    );

  return (
    <ChatProvider
      value={{
        messagesByChat,
        setMessagesByChat,
        selectedChat,
        goBackToChats: () => setSelectedChat(null),
      }}
    >
      <div className="mx-auto flex min-h-0 w-full min-w-0 flex-1 overflow-hidden">
        <ChatSidebar
          selectedChat={selectedChat}
          onSelectChat={setSelectedChat}
        />

        <div
          className={`min-h-0 min-w-0 flex-1 overflow-hidden ${
          selectedChat === null ? "hidden md:flex" : "flex"
          }`}
        >
          {children}
        </div>
      </div>
    </ChatProvider>
  );
}
