"use client";

import { useState } from "react";
import ChatSidebar from "../../components/chat/chatSidebar";
import { ChatProvider } from "../../components/chat/ChatContext";

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selectedChat, setSelectedChat] = useState<number | null>(null);

  return (
    <ChatProvider
      value={{
        selectedChat,
        goBackToChats: () => setSelectedChat(null),
      }}
    >
      <div className="mx-auto flex w-full min-w-0 flex-1">
        <ChatSidebar
          selectedChat={selectedChat}
          onSelectChat={setSelectedChat}
        />

        <div
          className={`min-w-0 flex-1 ${
            selectedChat === null ? "hidden md:flex" : "flex"
          }`}
        >
          {children}
        </div>
      </div>
    </ChatProvider>
  );
}


