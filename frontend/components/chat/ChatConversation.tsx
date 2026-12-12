"use client";

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useChat } from "./ChatContext";
import type { Message } from "./chatTypes";
import { getSocket } from "../../lib/socket";
import { Send, FileUp, ArrowLeft, MoreVertical, Users, MessageSquareOff, LogOut, X,} from "lucide-react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";

type ChatConversationProps = {
  chatId: string;
};

type MessagesResponse = {
  messages: Message[];
  nextCursor: string | null;
  hasMore: boolean;
};

function getInitials(username: string) {
  return (
    username
      .trim()
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

export default function ChatConversation({ chatId }: ChatConversationProps) {
  const router = useRouter();
  const notify = useToast();

  const {
    chats,
    messagesByChat,
    setMessagesByChat,
    goBackToChats,
    setDeletedChats,
    updateChatLastMessage,
    clearConversation,
  } = useChat();

  const currentChat = chats.find((chat) => chat.id === chatId);
  const messages = messagesByChat[chatId] ?? [];

  const [newMessage, setNewMessage] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [visibleTimeMessageId, setVisibleTimeMessageId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showLeaveMessage, setShowLeaveMessage] = useState(false);
  const [showDeleteChatConfirmation, setShowDeleteChatConfirmation] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Pagination state
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<{
    completed: number;
    total: number;
    currentFileName: string;
  } | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingAttachmentIdsRef = useRef<string[]>([]);
  const chatSettingsRef = useRef<HTMLDivElement>(null);

  const loadingOlderRef = useRef(false);

  const pendingPrependScrollRef = useRef<{
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);

  useEffect(() => {
    setShowSettings(false);
    setShowParticipants(false);
    setShowLeaveMessage(false);
    setShowDeleteChatConfirmation(false);
    setNewMessage("");
    setSelectedFiles([]);
    setIsSending(false);
    setUploadProgress(null);
    pendingAttachmentIdsRef.current = [];

    setNextCursor(null);
    setHasMoreMessages(false);
    setIsLoadingOlder(false);
    loadingOlderRef.current = false;
    pendingPrependScrollRef.current = null;
  }, [chatId]);

  useEffect(() => {
    if (!showSettings) return;

    const closeOnOutsidePress = (event: PointerEvent) => {
      if (
        chatSettingsRef.current &&
        !chatSettingsRef.current.contains(event.target as Node)
      ) {
        setShowSettings(false);
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePress);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
    };
  }, [showSettings]);

  const handleFileSelection = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "application/pdf",
      "text/plain",
    ];

    const validFiles: File[] = [];

    for (const file of files) {
      if (file.size === 0) {
        notify(`${file.name} is empty.`);
        continue;
      }

      if (file.size > 5 * 1024 * 1024) {
        notify(`${file.name} exceeds the 5 MB limit.`);
        continue;
      }

      if (!allowedTypes.includes(file.type)) {
        notify(`${file.name} has an unsupported file type.`);
        continue;
      }

      validFiles.push(file);
    }

    const remaining = 10 - selectedFiles.length;

    if (validFiles.length > remaining) {
      notify("You can attach a maximum of 10 files per message.");
    }

    setSelectedFiles((previous) => [
      ...previous,
      ...validFiles.slice(0, remaining),
    ]);
    e.target.value = "";
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  // Load the latest 50 messages when opening a chat.
  useEffect(() => {
    if (!currentChat) {
      setIsLoadingMessages(false);
      return;
    }

    let cancelled = false;

    const fetchMessages = async () => {
      try {
        setIsLoadingMessages(true);

        const response = await apiFetch(`/chat/${chatId}/messages`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to load messages.");
        }

        const data: MessagesResponse = await response.json();

        if (!cancelled) {
          setNextCursor(data.nextCursor);
          setHasMoreMessages(data.hasMore);

          setMessagesByChat((previousMessages) => {
            const existing = previousMessages[chatId] ?? [];
            const merged = new Map<string, Message>();

            data.messages.forEach((message) =>
              merged.set(message.id, message)
            );

            existing.forEach((message) =>
              merged.set(message.id, message)
            );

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
          notify(
            err instanceof Error
              ? err.message
              : "Failed to load messages."
          );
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

  // Load older messages when the user scrolls near the top.
  const loadOlderMessages = async () => {
    if (
      loadingOlderRef.current ||
      !hasMoreMessages ||
      !nextCursor ||
      isLoadingMessages
    ) {
      return;
    }

    loadingOlderRef.current = true;
    setIsLoadingOlder(true);

    try {
      const response = await apiFetch(
        `/chat/${chatId}/messages?cursor=${encodeURIComponent(nextCursor)}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to load older messages.");
      }

      const data: MessagesResponse = await response.json();

      const container = messagesContainerRef.current;

      if (container && data.messages.length > 0) {
        pendingPrependScrollRef.current = {
          scrollHeight: container.scrollHeight,
          scrollTop: container.scrollTop,
        };
      }

      setMessagesByChat((previousMessages) => {
        const existing = previousMessages[chatId] ?? [];
        const merged = new Map<string, Message>();

        // Add the older messages.
        data.messages.forEach((message) =>
          merged.set(message.id, message)
        );

        existing.forEach((message) =>
          merged.set(message.id, message)
        );

        return {
          ...previousMessages,
          [chatId]: Array.from(merged.values()).sort(
            (a, b) =>
              new Date(a.createdAt).getTime() -
              new Date(b.createdAt).getTime()
          ),
        };
      });

      setNextCursor(data.nextCursor);
      setHasMoreMessages(data.hasMore);
    } catch (err) {
      pendingPrependScrollRef.current = null;

      notify(
        err instanceof Error
          ? err.message
          : "Failed to load older messages."
      );
    } finally {
      loadingOlderRef.current = false;
      setIsLoadingOlder(false);
    }
  };

  useEffect(() => {
    if (!currentChat || !currentChat.isActive) return;

    const socket = getSocket();

    const handleConnect = () => {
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

      updateChatLastMessage(chatId, message);

      if (message.senderId === currentChat.currentUserId) {
        setNewMessage("");
        setSelectedFiles([]);
        setUploadProgress(null);
        pendingAttachmentIdsRef.current = [];

        setIsSending(false);
      }
    };

    const handleException = (payload: { message?: string } | string) => {
      const errorMessage =
        typeof payload === "string"
          ? payload
          : payload?.message ?? "A chat error occurred.";

      const uploadedIds = pendingAttachmentIdsRef.current;
      pendingAttachmentIdsRef.current = [];

      void Promise.allSettled(
        uploadedIds.map((id) =>
          apiFetch(`/uploads/${id}`, { method: "DELETE" })
        )
      );

      setUploadProgress(null);
      notify(errorMessage);
      setIsSending(false);
    };

    const handleConnectError = () => {
      notify("Unable to connect to chat. Please check your connection.");
      setIsSending(false);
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
  }, [
    chatId,
    currentChat?.isActive,
    currentChat?.currentUserId,
    setMessagesByChat,
  ]);

  useLayoutEffect(() => {
    const container = messagesContainerRef.current;

    if (!container) return;

    const previousScroll = pendingPrependScrollRef.current;

    if (previousScroll) {
      const heightDifference =
        container.scrollHeight - previousScroll.scrollHeight;

      container.scrollTop =
        previousScroll.scrollTop + heightDifference;

      pendingPrependScrollRef.current = null;
      return;
    }

    container.scrollTop = container.scrollHeight;
  }, [messages, chatId]);

  if (!currentChat) return null;

  const isClosed = !currentChat.isActive;
  const otherParticipant = currentChat.participants.find(
    (participant) => participant.id !== currentChat.currentUserId,
  );

  const handleGoToSlot = () => {
    if (!currentChat.slotId) {
      notify("The associated slot could not be found.");
      return;
    }

    setShowLeaveMessage(false);

    router.push(
      `/slot?slotId=${encodeURIComponent(currentChat.slotId)}`
    );
  };

  const handleSendMessage = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isClosed || isSending) return;

    const trimmedMessage = newMessage.trim();

    if (!trimmedMessage && selectedFiles.length === 0) return;

    const socket = getSocket();

    if (!socket.connected) {
      notify("Not connected to chat. Please try again.");
      return;
    }

    const uploadedIds: string[] = [];

    try {
      setIsSending(true);

      // Upload selected files one by one.
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];

        setUploadProgress({
          completed: i,
          total: selectedFiles.length,
          currentFileName: file.name,
        });

        const formData = new FormData();
        formData.append("file", file);

        const response = await apiFetch(
          `/uploads/chat/${chatId}/attachment`,
          {
            method: "POST",
            body: formData,
          }
        );

        if (!response.ok) {
          const data = await response.json().catch(() => null);

          throw new Error(
            data?.message || `Failed to upload ${file.name}.`
          );
        }

        const data: { fileId: string } = await response.json();

        uploadedIds.push(data.fileId);
        pendingAttachmentIdsRef.current = [...uploadedIds];

        setUploadProgress({
          completed: i + 1,
          total: selectedFiles.length,
          currentFileName: file.name,
        });
      }

      socket.emit("sendMessage", {
        chatId,
        content: trimmedMessage || undefined,
        attachmentIds: uploadedIds,
      });
    } catch (err) {
      pendingAttachmentIdsRef.current = [];

      await Promise.allSettled(
        uploadedIds.map((id) =>
          apiFetch(`/uploads/${id}`, { method: "DELETE" })
        )
      );

      setUploadProgress(null);
      notify(
        err instanceof Error
          ? err.message
          : "Failed to send message. Please try again."
      );
      setIsSending(false);
    }
  };

  const handleDeleteChat = async () => {
    try {
      const response = await apiFetch(`/chat/${chatId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || "Failed to delete chat.");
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
      notify(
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

        {currentChat.slotId === null && otherParticipant && (
          <div className="relative size-10 shrink-0">
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/profile/${encodeURIComponent(otherParticipant.id)}`
                )
              }
              aria-label={`View ${otherParticipant.username}'s profile`}
              className="size-full overflow-hidden rounded-full border border-gray-200 bg-[#f8b50e]/15"
            >
              {otherParticipant.avatarUrl ? (
                <img
                  src={otherParticipant.avatarUrl}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center font-semibold text-[#0b0e12]">
                  {getInitials(otherParticipant.username)}
                </div>
              )}
            </button>
            <span
              role="img"
              aria-label={`${otherParticipant.username} is ${otherParticipant.isOnline ? "online" : "offline"}`}
              className={`pointer-events-none absolute bottom-0 right-0 size-3 rounded-full border-2 border-white ${
                otherParticipant.isOnline ? "bg-green-500" : "bg-gray-400"
              }`}
            />
          </div>
        )}

        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-[#0b0e12]">
            {currentChat.title}
          </h2>
        </div>

        <div ref={chatSettingsRef} className="relative ml-auto">
          <button
            onClick={() => setShowSettings((prev) => !prev)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
            aria-label="Chat settings"
          >
            <MoreVertical size={22} />
          </button>

          {showSettings && (
            <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white py-2 shadow-lg">
              {currentChat.slotId !== null && (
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
              )}

              <button
                onClick={() => {
                  setShowDeleteChatConfirmation(true);
                  setShowSettings(false);
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm text-red-600 transition hover:bg-red-50"
              >
                <MessageSquareOff size={18} />
                {currentChat.slotId === null ? "Clear chat" : "Delete chat"}
              </button>

              {currentChat.slotId !== null && (
                <>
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
                </>
              )}
            </div>
          )}
        </div>
      </header>

      <div
        ref={messagesContainerRef}
        onScroll={(e) => {
          if (e.currentTarget.scrollTop <= 80) {
            void loadOlderMessages();
          }
        }}
        className="min-h-0 flex-1 overflow-y-auto p-5"
      >
        {isLoadingMessages ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-gray-400">Loading messages...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex min-h-full items-center justify-center">
            <p className="text-sm text-gray-400">
              No messages yet. Start the conversation!
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {isLoadingOlder && (
              <p className="py-2 text-center text-xs text-gray-400">
                Loading older messages...
              </p>
            )}

            {messages.map((message) => {
              const isOwnMessage =
                message.senderId === currentChat.currentUserId;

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
                    <button
                      type="button"
                      onClick={() =>
                        sender &&
                        router.push(
                          `/profile/${encodeURIComponent(sender.id)}`
                        )
                      }
                      aria-label={`View ${username}'s profile`}
                      className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-gray-200 bg-[#f8b50e]/20"
                    >
                      {sender?.avatarUrl ? (
                        <img
                          src={sender.avatarUrl}
                          alt={`${username}'s profile`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-[#0b0e12]">
                          {getInitials(username)}
                        </div>
                      )}
                    </button>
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
                      {message.content && (
                        <p className="break-words whitespace-pre-wrap text-sm">
                          {message.content}
                        </p>
                      )}

                      {message.attachments?.map((attachment) => (
                        <div key={attachment.id} className="mt-2">
                          {attachment.mimeType.startsWith("image/") ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewImage(
                                  `/api/uploads/${attachment.id}/download?inline=1`
                                );
                              }}
                              className="block cursor-zoom-in text-left"
                              aria-label={`Preview ${attachment.originalName}`}
                            >
                              <img
                                src={`/api/uploads/${attachment.id}/download?inline=1`}
                                alt={attachment.originalName}
                                className="max-h-64 max-w-full rounded-lg object-contain"
                              />
                            </button>
                          ) : (
                            <a
                              href={`/api/uploads/${attachment.id}/download`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="block break-all text-sm underline"
                            >
                              📎 {attachment.originalName}
                            </a>
                          )}
                        </div>
                      ))}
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
                    <button
                      type="button"
                      onClick={() =>
                        router.push(
                          `/profile/${encodeURIComponent(currentChat.currentUserId)}`
                        )
                      }
                      aria-label="View your profile"
                      className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-gray-200 bg-active"
                    >
                      {currentChat.participants.find(
                        (participant) =>
                          participant.id === currentChat.currentUserId
                      )?.avatarUrl ? (
                        <img
                          src={
                            currentChat.participants.find(
                              (participant) =>
                                participant.id === currentChat.currentUserId
                            )!.avatarUrl!
                          }
                          alt="Your profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm font-semibold">
                          {getInitials(
                            currentChat.participants.find(
                              (participant) =>
                                participant.id === currentChat.currentUserId
                            )?.username ?? "You"
                          )}
                        </div>
                      )}
                  </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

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
          <div className="mx-auto mb-1 flex max-w-3xl justify-end">
            <span className="text-xs text-gray-400">
              {newMessage.length}/2000
            </span>
          </div>

          {selectedFiles.length > 0 && (
            <div className="mx-auto mb-3 flex max-w-3xl flex-wrap gap-2">
              {selectedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="flex max-w-full items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
                >
                  <span className="max-w-48 truncate">{file.name}</span>

                  <span className="shrink-0 text-gray-400">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </span>

                  <button
                    type="button"
                    onClick={() => removeSelectedFile(index)}
                    disabled={isSending}
                    className="shrink-0 text-gray-500 hover:text-red-500"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {uploadProgress && (
            <div className="mx-auto mb-3 max-w-3xl rounded-lg bg-gray-100 px-3 py-2">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-gray-600">
                <span className="min-w-0 truncate">
                  {uploadProgress.completed === uploadProgress.total
                    ? "Sending message..."
                    : `Uploading ${uploadProgress.completed + 1} of ${uploadProgress.total}`}
                  {" · "}
                  {uploadProgress.currentFileName}
                </span>

                <span className="shrink-0">
                  {uploadProgress.completed}/{uploadProgress.total}
                </span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full rounded-full bg-[#f8b50e] transition-all duration-300"
                  style={{
                    width: `${
                      (uploadProgress.completed / uploadProgress.total) * 100
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          <form
            onSubmit={handleSendMessage}
            className="mx-auto flex max-w-3xl items-end gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-2 transition focus-within:border-[#f8b50e] focus-within:bg-white"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain"
              onChange={handleFileSelection}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSending}
              className="flex h-11 w-8 shrink-0 items-center justify-center rounded-xl text-gray-600 hover:bg-gray-200 disabled:opacity-40"
              aria-label="Attach files"
            >
              <FileUp size={19} />
            </button>

            <textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value.slice(0, 2000))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Write a message..."
              rows={1}
              maxLength={2000}
              disabled={isSending}
              className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={
                (!newMessage.trim() && selectedFiles.length === 0) || isSending
              }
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
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        `/profile/${encodeURIComponent(participant.id)}`
                      )
                    }
                    aria-label={`View ${participant.username}'s profile`}
                    className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-gray-200 bg-[#f8b50e]/15"
                  >
                    {participant.avatarUrl ? (
                      <img
                        src={participant.avatarUrl}
                        alt={`${participant.username}'s profile`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-semibold text-[#0b0e12]">
                        {getInitials(participant.username)}
                      </div>
                    )}
                  </button>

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
                  onClick={handleGoToSlot}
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
              {isClosed
                ? "Delete this conversation?"
                : "Clear this conversation?"}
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

      {previewImage && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
        >
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-3xl leading-none text-white transition hover:bg-black/60"
            aria-label="Close image preview"
          >
            <X size={24} />
          </button>

          <img
            src={previewImage}
            alt="Chat attachment preview"
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
