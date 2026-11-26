"use client";

import { useState, useRef, useEffect } from "react";
import { useChat } from "./ChatContext";
import { Send, Image } from "lucide-react";
import { conversations, MOCK_CURRENT_USER_ID } from "./conversation";

type ChatConversationProps = {
  chatId: string;
};

export default function ChatConversation({
  chatId,
}: ChatConversationProps) {
  const currentChat = conversations.find(
    (chat) => chat.id === chatId
  );

  const [newMessage, setNewMessage] = useState("");
  const [visibleTimeMessageId, setVisibleTimeMessageId] =
    useState<string | null>(null);

  const { messagesByChat, setMessagesByChat } = useChat();
  const messages = messagesByChat[chatId] ?? [];

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = messagesContainerRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, chatId]);

  if (!currentChat) return null;

  const handleSendMessage = (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    const trimmedMessage = newMessage.trim();

    if (!trimmedMessage) return;

    const message = {
      id: crypto.randomUUID(),
      chatId: currentChat.id,
      senderId: MOCK_CURRENT_USER_ID,
      content: trimmedMessage,
      createdAt: new Date().toISOString(),
    };

    setMessagesByChat((previousMessages) => ({
      ...previousMessages,
      [currentChat.id]: [
        ...(previousMessages[currentChat.id] ?? []),
        message,
      ],
    }));

    setNewMessage("");
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">

      <header className="flex h-[88px] shrink-0 items-center border-b border-gray-200 px-5">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-[#0b0e12]">
            {currentChat.title}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {currentChat.participants.map((participant) => (
              <span
                key={participant.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-600"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    participant.isOnline
                      ? "bg-green-500"
                      : "bg-gray-400"
                  }`}
                />
                {participant.username}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        className="min-h-0 flex-1 overflow-y-auto p-5"
      >
        <div className="flex flex-col gap-4">
          {messages.length === 0 ? (
            <div className="flex min-h-full items-center justify-center">
              <p className="text-sm text-gray-400">
                No messages yet. Start the conversation!
              </p>
            </div>
          ) : (
            messages.map((message) => {
              const isOwnMessage =
                message.senderId === MOCK_CURRENT_USER_ID;

              const sender = currentChat.participants.find(
                (participant) => participant.id === message.senderId
              );

              return (
                <div
                  key={message.id}
                  className={`flex ${
                    isOwnMessage ? "justify-end" : "justify-start"
                  }`}
                >
                  <div className="flex max-w-[75%] flex-col gap-1">

                    {!isOwnMessage && (
                      <span className="px-1 text-xs font-medium text-gray-500">
                        {sender?.username ?? "Unknown user"}
                      </span>
                    )}

                    {/* Message Bubble */}
                    <div
                      onClick={() =>
                        setVisibleTimeMessageId(
                          visibleTimeMessageId === message.id
                            ? null
                            : message.id
                        )
                      }
                      className={`cursor-pointer rounded-2xl px-4 py-3 ${
                        isOwnMessage
                          ? "rounded-br-sm bg-[#f8b50e] text-[#0b0e12]"
                          : "rounded-bl-sm bg-gray-100 text-[#0b0e12]"
                      }`}
                    >
                      <p className="break-words text-sm">
                        {message.content}
                      </p>
                    </div>

                    {/* Message Timestamp */}
                    {visibleTimeMessageId === message.id && (
                      <span
                        className={`px-1 text-xs text-gray-400 ${
                          isOwnMessage ? "text-right" : "text-left"
                        }`}
                      >
                        {new Date(message.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}

                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Message Input */}
      <div className="shrink-0 border-t border-gray-100 px-4 py-4 md:px-8">
        <form
          onSubmit={handleSendMessage}
          className="mx-auto flex max-w-3xl items-end gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-2 transition focus-within:border-[#f8b50e] focus-within:bg-white"
        >
          <button
            type="button"
            className="flex h-11 w-8 shrink-0 items-center justify-center rounded-xl"
            aria-label="Attach image"
          >
            <Image size={19} />
          </button>

          <textarea
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Write a message..."
            rows={1}
            className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f8b50e] text-[#0b0e12] transition hover:bg-[#e5a500] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send message"
          >
            <Send size={19} />
          </button>
        </form>
      </div>

    </div>
  );
}
