
"use client";

import { MessagesSquare, ArrowLeft } from "lucide-react";
import { useChat } from "../../components/chat/ChatContext";
import ChatConversation from "../../components/chat/ChatConversation";
import { CHATBOT_ID } from "../../components/chat/conversation";
import ChatbotConversation from "../../components/chatbot/ChatbotConversation";

export default function Home() {
  const { selectedChat, goBackToChats } = useChat();

  return (
    <main className="my-3 mb-20 mx-3 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white md:mx-0 md:mr-3 md:mb-3">

      <div className="p-3 md:hidden">
        <button
          onClick={goBackToChats}
          className="flex items-center gap-2 rounded-lg p-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
        >
          <ArrowLeft size={20} />
          Back to chats
        </button>
      </div>

      {selectedChat === null ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="mb-4 rounded-full bg-[#f8b50e]/10 p-5">
            <MessagesSquare size={36} className="text-[#f8b50e]" />
          </div>

          <h2 className="text-xl font-semibold text-[#0b0e12]">
            Good plans start here.
          </h2>

          <p className="mt-2 max-w-sm px-4 text-sm text-gray-500">
            Coordinate the details, get to know your group, and get ready
            to meet beyond the screen.
          </p>
        </div>
      ) : selectedChat === CHATBOT_ID ? (
        <ChatbotConversation />
      ) : (
        <ChatConversation chatId={selectedChat} />
      )}
    </main>
  );
}

