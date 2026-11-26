
"use client";

import { conversations, CHATBOT_ID } from "./conversation";
import Image from "next/image";
import { useState } from "react";
import { useChat } from "./ChatContext";

type ChatSidebarProps = {
  selectedChat: string | null;
  onSelectChat: (id: string) => void;
};

const ChatSidebar = ({
  selectedChat,
  onSelectChat,
}: ChatSidebarProps) => {
  const [activeFilter, setActiveFilter] = useState("All");

  const { messagesByChat } = useChat();

  const filteredChats = conversations
    .filter((chat) => {
      const matchesFilter =
        activeFilter === "Active"
          ? chat.isActive
          : activeFilter === "Archived"
            ? !chat.isActive
            : true;

      const matchesSearch = chat.title
        .toLowerCase()

      return matchesFilter && matchesSearch;
    })
    .sort((a, b) => {
      const aMessages = messagesByChat[a.id] ?? a.messages;
      const bMessages = messagesByChat[b.id] ?? b.messages;

      const aLatest = Math.max(
        0,
        ...aMessages.map((message) =>
          new Date(message.createdAt).getTime()
        )
      );

      const bLatest = Math.max(
        0,
        ...bMessages.map((message) =>
          new Date(message.createdAt).getTime()
        )
      );

      return bLatest - aLatest;
    });

  return (
    <aside
      className={`mt-3 mx-3 mb-20 flex h-[calc(100%-5.75rem)] min-h-0 w-[calc(100%-1.5rem)] shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white md:my-3 md:h-[calc(100%-1.5rem)] md:w-80 ${
        selectedChat !== null ? "hidden md:flex" : "flex"
      }`}
    >
    <header className="flex h-[88px] shrink-0 flex-col justify-center gap-1 border-b border-gray-200 px-4">
      <h2 className="text-2xl font-bold text-[#0b0e12]">
        Messages
      </h2>

      <p className="text-sm text-gray-500">
        {conversations.length} active conversations
      </p>
    </header>

      <div className="flex shrink-0 items-center gap-2 px-4 py-4">
        {["All", "Active", "Archived"].map((filter) => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              activeFilter === filter
                ? "bg-[#f8b50e] text-[#0b0e12]"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onSelectChat(CHATBOT_ID)}
        className={`mx-3 mb-2 flex shrink-0 items-center gap-3 rounded-xl border p-3 text-left transition ${
          selectedChat === CHATBOT_ID
            ? "border-[#333333] bg-[#171717]"
            : "border-[#333333] bg-[#171717] hover:bg-[#262626]"
        }`}
      >
        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-[#f8b50e]">
          <Image
            src="/Bot-avatar.png"
            alt="WeMeet Assistant"
            width={44}
            height={44}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white">
            WeMeet AI
          </h3>

          <p className="truncate text-xs text-gray-400">
            Your personal WeMeet sidekick
          </p>
        </div>

        <span className="rounded-full bg-[#f8b50e]/20 px-2 py-1 text-[10px] font-semibold text-[#f8b50e]">
          AI
        </span>
      </button>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        {filteredChats.map((chat) => (
          <button
            onClick={() => onSelectChat(chat.id)}
            key={chat.id}
            className={`flex w-full items-start rounded-xl border-b border-gray-200 p-3 text-left transition last:border-b-0 ${
              selectedChat === chat.id
                ? "bg-[#f8b50e]/10"
                : "hover:bg-gray-100"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate text-sm font-semibold text-[#0b0e12]">
                  {chat.title}
                </h3>

                <span className="shrink-0 text-xs text-gray-500">
                  {chat.time}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="truncate text-xs text-gray-500">
                  {chat.lastMessage}
                </p>

                {chat.unread > 0 && (
                  <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#f8b50e] px-1 text-xs font-semibold text-[#0b0e12]">
                    {chat.unread}
                  </span>
                )}
              </div>
            </div>
          </button>
        ))}

        {filteredChats.length === 0 && (
          <p className="py-8 text-center text-sm text-gray-400">
            No conversations found.
          </p>
        )}
      </div>
    </aside>
  );
};

export default ChatSidebar;

