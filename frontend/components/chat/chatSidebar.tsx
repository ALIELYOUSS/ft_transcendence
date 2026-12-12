"use client";

import { CHATBOT_ID } from "./chatTypes";
import Image from "next/image";
import { useState } from "react";
import { useChat } from "./ChatContext";
import { useT } from "@/lib/i18n/client";
import { currentLocale } from "@/lib/i18n/config";

type ChatSidebarProps = {
  selectedChat: string | null;
  onSelectChat: (id: string) => void;
  isLoading: boolean;
  error: string | null;
  unreadByChat: Record<string, number>;
};

const formatMessageTime = (date: string | null) => {
  if (!date) return "";

  const messageDate = new Date(date);

  if (Number.isNaN(messageDate.getTime())) return "";

  const today = new Date();
  const isToday =
    messageDate.getDate() === today.getDate() &&
    messageDate.getMonth() === today.getMonth() &&
    messageDate.getFullYear() === today.getFullYear();

  return isToday
    ? messageDate.toLocaleTimeString(currentLocale(), {
        hour: "2-digit",
        minute: "2-digit",
      })
    : messageDate.toLocaleDateString(currentLocale(), {
        month: "short",
        day: "numeric",
      });
};

const ChatSidebar = ({
  selectedChat,
  onSelectChat,
  isLoading,
  error,
  unreadByChat,
}: ChatSidebarProps) => {
  const t = useT();
  const [activeFilter, setActiveFilter] = useState("All");

  const { chats, deletedChats } = useChat();

  const filteredChats = chats
    .filter((chat) => {
      if (deletedChats.includes(chat.id)) return false;

      if (activeFilter === "Active") return chat.isActive;
      if (activeFilter === "Closed") return !chat.isActive;

      return true;
    })
    .sort((a, b) => {
      const aDate = new Date(
        a.lastMessage?.createdAt ?? a.createdAt
      ).getTime();
    
      const bDate = new Date(
        b.lastMessage?.createdAt ?? b.createdAt
      ).getTime();
    
      return bDate - aDate;
    });

  const activeConversationsCount = chats.filter(
    (chat) => chat.isActive && !deletedChats.includes(chat.id)
  ).length;

  return (
    <aside
      className={`mt-3 mx-3 mb-20 flex h-[calc(100%-5.75rem)] min-h-0 w-[calc(100%-1.5rem)] shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white md:my-3 md:h-[calc(100%-1.5rem)] md:w-80 ${
        selectedChat !== null ? "hidden md:flex" : "flex"
      }`}
    >
      <header className="flex h-[88px] shrink-0 flex-col justify-center gap-1 border-b border-gray-200 px-4">
        <h2 className="text-2xl font-bold text-[#0b0e12]">
          {t("nav.messages")}
        </h2>

        <p className="text-sm text-gray-500">
          {t("chat.activeCount", { count: activeConversationsCount })}
        </p>
      </header>

      <div className="flex shrink-0 items-center gap-2 px-4 py-4">
        {["All", "Active", "Closed"].map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => setActiveFilter(filter)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              activeFilter === filter
                ? "bg-[#f8b50e] text-[#0b0e12]"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {t(`chat.filter.${filter.toLowerCase()}`)}
          </button>
        ))}
      </div>

      {activeFilter !== "Closed" && (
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
              alt={t("chatbot.name")}
              width={44}
              height={44}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-white">
              {t("chatbot.title")}
            </h3>

            <p className="truncate text-xs text-gray-400">
              {t("chatbot.tagline")}
            </p>
          </div>

          <span className="rounded-full bg-[#f8b50e]/20 px-2 py-1 text-[0.625rem] font-semibold text-[#f8b50e]">
            AI
          </span>
        </button>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-gray-400">
            Loading conversations...
          </p>
        ) : error ? (
          <p className="px-2 py-8 text-center text-sm text-red-500">
            {error}
          </p>
        ) : (
          <>
            {filteredChats.map((chat) => {
              const unreadCount = unreadByChat[chat.id] ?? 0;

              return (
                <button
                  onClick={() => onSelectChat(chat.id)}
                  type="button"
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

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs text-gray-500">
                          {formatMessageTime(
                            chat.lastMessage?.createdAt ?? null
                          )}
                        </span>

                        {unreadCount > 0 && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f8b50e] px-1.5 text-[0.625rem] font-bold text-[#0b0e12]">
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-gray-500">
                        {chat.lastMessage
                          ? chat.lastMessage.content?.trim() || t("chat.sentAttachment")
                          : t("chat.noMessages")}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredChats.length === 0 && (
              <p className="py-8 text-center text-sm text-gray-400">
                {t("chat.noConversations")}
              </p>
            )}
          </>
        )}
      </div>
    </aside>
  );
};

export default ChatSidebar;
