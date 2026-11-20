
"use client";

import { conversations } from "./conversation";

type ChatConversationProps = {
  chatId: string;
};

export default function ChatConversation({
  chatId,
}: ChatConversationProps) {
  const currentChat = conversations.find(
    (chat) => chat.id === chatId
  );

  if (!currentChat) return null;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center border-b border-gray-200 px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0b0e12]">
            {currentChat.title}
          </h2>

          <p className="text-sm text-gray-500">
            {currentChat.participants
              .map((participant) => participant.username)
              .join(", ")}
          </p>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm text-gray-400">
            No messages yet. Start the conversation!
          </p>
        </div>
      </div>

      <form className="flex items-center gap-3 border-t border-gray-200 p-4">
        <input
          type="text"
          placeholder="Write a message..."
          className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#f8b50e]"
        />

        <button
          type="submit"
          className="rounded-xl bg-[#f8b50e] px-5 py-3 text-sm font-semibold text-[#0b0e12] transition hover:bg-[#e5a900]"
        >
          Send
        </button>
      </form>
    </div>
  );
}
