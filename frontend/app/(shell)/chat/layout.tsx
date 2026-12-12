"use client";

import { useEffect, useRef, useState } from "react";
import ChatSidebar from "../../../components/chat/chatSidebar";
import { ChatProvider, type ChatSummary, } from "../../../components/chat/ChatContext";
import type { Message } from "../../../components/chat/chatTypes";
import { CHATBOT_ID } from "../../../components/chat/chatTypes";
import { getSocket } from "../../../lib/socket";
import { useNotifications } from "@/components/notifications/NotificationContext";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n/client";

function getUserId(payload: unknown): string | null {
  if (typeof payload === "string") return payload;

  if (
    typeof payload === "object" &&
    payload !== null &&
    "userId" in payload &&
    typeof payload.userId === "string"
  ) {
    return payload.userId;
  }

  return null;
}

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = useT();
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [messagesByChat, setMessagesByChat] = useState<
    Record<string, Message[]>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const onlineUserIds = useRef<Set<string>>(new Set());
  const notify = useToast();

  const {
    unreadByChat,
    markChatNotificationsAsRead,
    isLoadingNotifications,
  } = useNotifications();

  useEffect(() => {
    const fetchChats = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await apiFetch("/chat", {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error(`Failed to load chats `);
        }

        const data: ChatSummary[] = await response.json();

        setChats(
          data.map((chat) => ({
            ...chat,
            participants: chat.participants.map((participant) => ({
              ...participant,
              isOnline: onlineUserIds.current.has(participant.id),
            })),
          }))
        );

        setMessagesByChat({});

        const requestedUserId = new URLSearchParams(window.location.search).get("userId");
        if (requestedUserId) {
          try {
            const directResponse = await apiFetch(
              `/chat/direct/${encodeURIComponent(requestedUserId)}`,
              {
                method: "POST",
                credentials: "include",
              },
            );

            if (!directResponse.ok) {
              throw new Error(t("chat.directFailed"));
            }

            const directChat: ChatSummary = await directResponse.json();
            const chatWithOnlineStatus = {
              ...directChat,
              participants: directChat.participants.map((participant) => ({
                ...participant,
                isOnline: onlineUserIds.current.has(participant.id),
              })),
            };

            setChats((previousChats) => [
              chatWithOnlineStatus,
              ...previousChats.filter((chat) => chat.id !== directChat.id),
            ]);
            setSelectedChat(directChat.id);
          } catch (err) {
            notify(
              err instanceof Error
                ? err.message
                : t("chat.directFailed"),
            );
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : t("chat.loadConversationsFailed")
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchChats();
  }, [notify]);

  useEffect(() => {
    const socket = getSocket();

    const updateUserStatus = (userId: string, isOnline: boolean) => {
      if (isOnline) {
        onlineUserIds.current.add(userId);
      } else {
        onlineUserIds.current.delete(userId);
      }

      setChats((previousChats) =>
        previousChats.map((chat) => ({
          ...chat,
          participants: chat.participants.map((participant) =>
            participant.id === userId
              ? { ...participant, isOnline }
              : participant
          ),
        }))
      );
    };

    const handleOnlineUsers = (userIds: string[]) => {
      onlineUserIds.current = new Set(userIds);

      setChats((previousChats) =>
        previousChats.map((chat) => ({
          ...chat,
          participants: chat.participants.map((participant) => ({
            ...participant,
            isOnline: onlineUserIds.current.has(participant.id),
          })),
        }))
      );
    };

    const handleUserOnline = (payload: unknown) => {
      const userId = getUserId(payload);

      if (userId) {
        updateUserStatus(userId, true);
      }
    };

    const handleUserOffline = (payload: unknown) => {
      const userId = getUserId(payload);

      if (userId) {
        updateUserStatus(userId, false);
      }
    };

    const requestOnlineUsers = () => {
      socket.emit("getOnlineUsers");
    };

    socket.on("onlineUsers", handleOnlineUsers);
    socket.on("userOnline", handleUserOnline);
    socket.on("userOffline", handleUserOffline);
    socket.on("connect", requestOnlineUsers);

    if (socket.connected) {
      requestOnlineUsers();
    }

    return () => {
      socket.off("onlineUsers", handleOnlineUsers);
      socket.off("userOnline", handleUserOnline);
      socket.off("userOffline", handleUserOffline);
      socket.off("connect", requestOnlineUsers);
    };
  }, []);

  useEffect(() => {
    if (!selectedChat || selectedChat === CHATBOT_ID) {
      return;
    }

    if (isLoadingNotifications) {
      return;
    }

    if ((unreadByChat[selectedChat] ?? 0) > 0) {
      markChatNotificationsAsRead(selectedChat);
    }
  }, [
    selectedChat,
    unreadByChat,
    isLoadingNotifications,
    markChatNotificationsAsRead,
  ]);

  const handleClearConversation = (chatId: string) => {
    setChats((previousChats) =>
      previousChats.map((chat) =>
        chat.id === chatId
          ? { ...chat, lastMessage: null }
          : chat
      )
    );
  };

  const handleUpdateChatLastMessage = (
    chatId: string,
    message: Message
  ) => {
    setChats((previousChats) =>
      previousChats.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              lastMessage: {
                id: message.id,
                senderId: message.senderId,
                content: message.content,
                createdAt: message.createdAt,
              },
            }
          : chat
      )
    );
  };

  const handleSelectChat = (chatId: string) => {
    setSelectedChat(chatId);
  };

  return (
    <ChatProvider
      value={{
        selectedChat,
        goBackToChats: () => setSelectedChat(null),
        chats,
        messagesByChat,
        setMessagesByChat,
        clearConversation: handleClearConversation,
        updateChatLastMessage: handleUpdateChatLastMessage,
      }}
    >
      <div className="mx-auto flex h-[78vh] w-full min-w-0 overflow-hidden">
        <ChatSidebar
          selectedChat={selectedChat}
          onSelectChat={handleSelectChat}
          isLoading={isLoading}
          error={error}
          unreadByChat={unreadByChat}
        />

        <div
          className={`min-h-0 min-w-0 flex-1 overflow-hidden ${
            selectedChat === null ? "hidden md:flex" : "flex"
          }`}
        >
          {children}
        </div>
      </div>
    </ChatProvider>
  );
}