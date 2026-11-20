"use client";

import { useState } from "react";
import ChatSidebar from "@/components/chat/chatSidebar";
import { ChatProvider } from "@/components/chat/ChatContext";

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);

  return (
    <ChatProvider
      value={{
        selectedChat,
        goBackToChats: () => setSelectedChat(null),
      }}
    >
      <div className="flex min-h-[70vh] w-full min-w-0 flex-1 gap-3">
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


