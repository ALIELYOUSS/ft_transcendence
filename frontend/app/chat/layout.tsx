"use client";

import { useState } from "react";
import ChatSidebar from "@/components/chat/chatSidebar";
import { ChatProvider } from "@/components/chat/ChatContext";
import Sidebar from "@/components/layout/leftbar";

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
      <div className="flex min-h-screen w-full bg-[#F5F5F2]">
        <Sidebar />

        <main className="flex min-w-0 flex-1 flex-col pt-16">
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
        </main>
      </div>
    </ChatProvider>
  );
}


