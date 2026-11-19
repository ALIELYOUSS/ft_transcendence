"use client";

import { conversations } from "./conversation";

import { Search } from "lucide-react";
import { useState } from "react";

type ChatSidebarProps = {
  selectedChat: number | null;
  onSelectChat: (id: number) => void;
};

const ChatSidebar = ({
  selectedChat,
  onSelectChat,
}: ChatSidebarProps) => {
    const [searchQuery, setSearchQuery] = useState("");
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [activeFilter, setActiveFilter] = useState("All");

    return <aside className={`mt-3 mx-3 mb-20 flex h-[calc(100%-5.75rem)] w-[calc(100%-1.5rem)] shrink-0 flex-col rounded-2xl border border-gray-200 bg-white md:w-80 md:my-3 md:h-[calc(100%-1.5rem)] ${
              selectedChat !== null ? "hidden md:flex" : "flex"
            }`}>
                <header className="flex items-center gap-2 border-b border-gray-200 px-4 py-5">

                    {isSearchOpen ? (
                        <input
                            type="search"
                            autoFocus
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search..."
                            className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none focus:border-[#f8b50e]"
                        />
                    ) : (
                        <h2 className="flex-1 text-2xl font-bold text-[#0b0e12]">
                            Messages
                        </h2>
                    )}

                    <button
                        onClick={() => setIsSearchOpen(!isSearchOpen)}
                        type="button"
                        aria-label="Toggle search"
                        className="shrink-0 rounded-full p-2 text-[#0b0e12] transition hover:bg-gray-100"
                    >
                        <Search size={20} />
                    </button>
                
                </header>
                
                <div className="flex items-center gap-2 px-4 py-4">
                    {["All", "Active", "Archived"].map((filter)=> (
                        <button 
                            key={filter}
                            onClick={() => setActiveFilter(filter)}
                            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                                activeFilter === filter
                                ? "bg-[#f8b50e] text-[#0b0e12]"
                                :"bg-gray-100 text-gray-600 hover:bg-gray-200"
                            }`}
                        >
                            {filter}
                        </button>
                    ))}
                </div>
                <div className="flex-1 overflow-y-auto px-3 pb-3">
                    {conversations
                      .filter((chat) => {
                        if (activeFilter === "Active") return chat.isActive;
                        if (activeFilter === "Archived") return !chat.isActive;
                        return true;
                      })
                      .map((chat) => (
                        <button
                          onClick={() => onSelectChat(chat.id)}
                          key={chat.id}
                          className={`flex w-full items-start rounded-xl border-b border-gray-200 p-3 text-left transition last:border-b-0 ${
                          selectedChat === chat.id
                          ? "bg-[#f8b50e]/10"
                          : "hover:bg-gray-100"}`}
                        >

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="truncate text-sm font-semibold text-[#0b0e12]">
                                {chat.name}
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
                    </div>
            </aside>
}

export default ChatSidebar;