"use client";

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import type { FormEvent } from "react";
import { useChat } from "./ChatContext";
import type { Message } from "./chatTypes";
import { getSocket } from "../../lib/socket";
import { Send, Puzzle, ArrowLeft, MoreVertical, Users, MessageSquareOff, LogOut, X } from "lucide-react";

type ChatConversationProps = {
  chatId: string;
};

export default function ChatConversation({ chatId }: ChatConversationProps) {
  const {
    chats,
    messagesByChat,
    setMessagesByChat,
    goBackToChats,
    setDeletedChats,
  } = useChat();

  const currentChat = chats.find((chat) => chat.id === chatId);
  const messages = messagesByChat[chatId] ?? [];

  const [newMessage, setNewMessage] = useState("");
  const [visibleTimeMessageId, setVisibleTimeMessageId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showLeaveMessage, setShowLeaveMessage] = useState(false);
  const [showDeleteChatConfirmation, setShowDeleteChatConfirmation] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { clearConversation } = useChat();
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowSettings(false);
    setShowParticipants(false);
    setShowLeaveMessage(false);
    setShowDeleteChatConfirmation(false);
    setNewMessage("");
    setError(null);
  }, [chatId]);

  useEffect(() => {
    if (!currentChat) {
      setIsLoadingMessages(false);
      return;
    }

    let cancelled = false;

    const fetchMessages = async () => {
      try {
        setIsLoadingMessages(true);
        setError(null);

        const response = await fetch(`/api/chat/${chatId}/messages`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error(`Failed to load messages (${response.status})`);
        }

        const data: Message[] = await response.json();

        if (!cancelled) {
          setMessagesByChat((previousMessages) => {
            const existing = previousMessages[chatId] ?? [];
            const merged = new Map<string, Message>();

            data.forEach((message) => merged.set(message.id, message));
            existing.forEach((message) => merged.set(message.id, message));

            return {
              ...previousMessages,
              [chatId]: Array.from(merged.values()).sort(
                (a, b) =>
                  new Date(a.createdAt).getTime() -
                  new Date(b.createdAt).getTime()
              ),
            };
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load messages.");
        }
      } finally {
        if (!cancelled) {
          setIsLoadingMessages(false);
        }
      }
    };

    fetchMessages();

    return () => {
      cancelled = true;
    };
  }, [chatId, currentChat, setMessagesByChat]);

  useEffect(() => {
    if (!currentChat || !currentChat.isActive) return;

    const socket = getSocket();

    const handleConnect = () => {
      setError(null);
      socket.emit("joinChat", { chatId });
    };

    const handleNewMessage = (message: Message) => {
      if (message.chatId !== chatId) return;

      setMessagesByChat((previousMessages) => {
        const existing = previousMessages[chatId] ?? [];

        if (existing.some((item) => item.id === message.id)) {
          return previousMessages;
        }

        return {
          ...previousMessages,
          [chatId]: [...existing, message],
        };
      });
    };

    const handleException = (payload: { message?: string } | string) => {
      const message =
        typeof payload === "string"
          ? payload
          : payload?.message ?? "A chat error occurred.";

      setError(message);
      setIsSending(false);
    };

    const handleConnectError = () => {
      setError("Unable to connect to chat. Please check your connection.");
    };

    socket.on("connect", handleConnect);
    socket.on("newMessage", handleNewMessage);
    socket.on("exception", handleException);
    socket.on("connect_error", handleConnectError);

    if (socket.connected) {
      handleConnect();
    } else {
      socket.connect();
    }

    return () => {
      if (socket.connected) {
        socket.emit("leaveChat", { chatId });
      }

      socket.off("connect", handleConnect);
      socket.off("newMessage", handleNewMessage);
      socket.off("exception", handleException);
      socket.off("connect_error", handleConnectError);
    };
  }, [chatId, currentChat?.isActive, setMessagesByChat]);

  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, chatId]);

  if (!currentChat)
    return null;

  const isClosed = !currentChat.isActive;

  const handleSendMessage = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isClosed || isSending) return;

    const trimmedMessage = newMessage.trim();

    if (!trimmedMessage) return;

    const socket = getSocket();

    if (!socket.connected) {
      setError("Not connected to chat. Please try again.");
      return;
    }

    try {
      setIsSending(true);
      setError(null);

      socket.emit("sendMessage", {
        chatId,
        content: trimmedMessage,
      });

      setNewMessage("");
      setIsSending(false);
    } catch {
      setError("Failed to send message. Please try again.");
      setIsSending(false);
    }
  };

  const handleDeleteChat = async () => {
    try {
      const response = await fetch(`/api/chat/${chatId}`, {
        method: "DELETE",
        credentials: "include",
      });
    
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || "Failed to delete chat");
      }
    
      if (currentChat.isActive) {
        setMessagesByChat((previousMessages) => ({
          ...previousMessages,
          [chatId]: [],
        }));
      
        clearConversation(chatId);
      } else {
        setDeletedChats((previous) =>
          previous.includes(chatId) ? previous : [...previous, chatId]
        );
      
        setMessagesByChat((previousMessages) => {
          const updatedMessages = { ...previousMessages };
          delete updatedMessages[chatId];
          return updatedMessages;
        });
      }
    
      setShowDeleteChatConfirmation(false);
      setShowLeaveMessage(false);
      goBackToChats();
    } catch (error) {
      console.error("Failed to delete chat:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Something went wrong while deleting the chat."
      );
    }
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex h-[88px] shrink-0 items-center gap-3 border-b border-gray-200 px-4">
        <button
          onClick={goBackToChats}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-700 transition hover:bg-gray-100 md:hidden"
          aria-label="Back to conversations"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-[#0b0e12]">
            {currentChat.title}
          </h2>
        </div>

        <div className="relative ml-auto">
          <button
            onClick={() => setShowSettings((prev) => !prev)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
            aria-label="Chat settings"
          >
            <MoreVertical size={22} />
          </button>

          {showSettings && (
            <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white py-2 shadow-lg">
              <button
                onClick={() => {
                  setShowParticipants(true);
                  setShowSettings(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm text-gray-700 transition hover:bg-gray-50"
              >
                <Users size={18} />
                See all participants
              </button>

              <button
                onClick={() => {
                  setShowDeleteChatConfirmation(true);
                  setShowSettings(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm text-red-600 transition hover:bg-red-50"
              >
                <MessageSquareOff size={18} />
                Delete chat
              </button>

              <div className="my-1 border-t border-gray-100" />

              <button
                onClick={() => {
                  setShowLeaveMessage(true);
                  setShowSettings(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm text-red-600 transition hover:bg-red-50"
              >
                <LogOut size={18} />
                Leave chat
              </button>
            </div>
          )}
        </div>
      </header>

      <div
        ref={messagesContainerRef}
        className="min-h-0 flex-1 overflow-y-auto p-5"
      >
        {isLoadingMessages ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-gray-400">Loading messages...</p>
          </div>
        ) : error && messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-red-500">{error}</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex min-h-full items-center justify-center">
            <p className="text-sm text-gray-400">
              No messages yet. Start the conversation!
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((message) => {
              const isOwnMessage = message.senderId === currentChat.currentUserId;

              const sender = currentChat.participants.find(
                (participant) => participant.id === message.senderId
              );

              const username = isOwnMessage
                ? "You"
                : sender?.username ?? "Unknown user";

              return (
                <div
                  key={message.id}
                  className={`flex items-end gap-2 ${
                    isOwnMessage ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isOwnMessage && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f8b50e]/20 text-sm font-semibold text-[#0b0e12]">
                      {username.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="flex max-w-[75%] flex-col gap-1">
                    {!isOwnMessage && (
                      <span className="px-1 text-xs font-medium text-gray-500">
                        {username}
                      </span>
                    )}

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
                      <p className="break-words text-sm">{message.content}</p>
                    </div>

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

                  {isOwnMessage && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0b0e12] text-sm font-semibold text-white">
                      Y
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {error && messages.length > 0 && (
        <p className="shrink-0 px-4 pb-2 text-center text-xs text-red-500">
          {error}
        </p>
      )}

      {isClosed ? (
        <div className="flex shrink-0 flex-col items-center justify-center px-4 py-6 md:px-8">
          <p className="mt-1 text-xs text-gray-500">
            This chat is closed
          </p>

          <p className="mt-1 text-center text-xs text-gray-500">
            You can still view previous messages, but sending new messages is disabled.
          </p>
        </div>
      ) : (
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
              <Puzzle size={19} />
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
              disabled={isSending}
              className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={!newMessage.trim() || isSending}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f8b50e] text-[#0b0e12] transition hover:bg-[#e5a500] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send message"
            >
              <Send size={19} />
            </button>
          </form>
        </div>
      )}

      {showParticipants && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowParticipants(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#0b0e12]">
                  Participants
                </h2>

                <p className="text-sm text-gray-500">
                  {currentChat.participants.length} members
                </p>
              </div>

              <button
                onClick={() => setShowParticipants(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label="Close participants"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {currentChat.participants.map((participant) => (
                <div
                  key={participant.id}
                  className="flex items-center gap-3 rounded-xl p-2 hover:bg-gray-50"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f8b50e]/15 font-semibold text-[#0b0e12]">
                    {participant.username.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0b0e12]">
                      {participant.username}
                    </p>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          participant.isOnline ? "bg-green-500" : "bg-gray-400"
                        }`}
                      />

                      <span className="text-xs text-gray-500">
                        {participant.isOnline ? "Online" : "Offline"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showLeaveMessage && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowLeaveMessage(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-[#0b0e12]">
              {isClosed ? "This chat is already closed" : "Leave this chat?"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              {isClosed
                ? "This chat is already closed. Do you want to delete this conversation?"
                : "This chat is linked to a meetup slot. To leave this conversation, you must leave the associated slot first."}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowLeaveMessage(false)}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
              >
                Cancel
              </button>

              {isClosed ? (
                <button
                  onClick={handleDeleteChat}
                  className="rounded-xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600"
                >
                  Delete chat
                </button>
              ) : (
                <button
                  onClick={() => setShowLeaveMessage(false)}
                  className="rounded-xl bg-[#f8b50e] px-4 py-2.5 text-sm font-semibold text-[#0b0e12] transition hover:bg-[#e5a500]"
                >
                  Go to slot
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showDeleteChatConfirmation && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowDeleteChatConfirmation(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-[#0b0e12]">
              {isClosed ? "Delete this conversation?" : "Clear this conversation?"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              {isClosed
                ? "Are you sure you want to delete this conversation? This action cannot be undone."
                : "Are you sure you want to clear this conversation? This action cannot be undone."}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteChatConfirmation(false)}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                onClick={handleDeleteChat}
                className="rounded-xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600"
              >
                {isClosed ? "Delete chat" : "Clear messages"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
