"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useRef } from "react";
import type { ReactNode } from "react";
import { getSocket } from "@/lib/socket";
import { apiFetch } from "@/lib/api";

export type AppNotification = {
  id: string;
  userId: string;
  actorId: string | null;
  type: string;
  action: string;
  title: string;
  message: string;
  data: {
    chatId?: string;
    slotId?: string;
    postId?: string;
  } | null;
  isRead: boolean;
  createdAt: string;
  actor?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  } | null;
};

type NotificationsPage = {
  notifications: AppNotification[];
  hasMore: boolean;
  nextCursor: string | null;
};

type NotificationContextType = {
  notifications: AppNotification[];
  unreadNotificationCount: number;
  unreadChatCount: number;
  unreadByChat: Record<string, number>;
  isLoadingNotifications: boolean;
  isLoadingMoreNotifications: boolean;
  hasMoreNotifications: boolean;
  refreshNotifications: () => Promise<void>;
  loadMoreNotifications: () => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markChatNotificationsAsRead: (chatId: string) => Promise<void>;
};

const NotificationContext = createContext<
  NotificationContextType | undefined
>(undefined);

export function NotificationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [notifications, setNotifications] = useState<
    AppNotification[]
  >([]);

  const [isLoadingNotifications, setIsLoadingNotifications] =
    useState(true);

  const [isLoadingMoreNotifications, setIsLoadingMoreNotifications] =
    useState(false);

  const [hasMoreNotifications, setHasMoreNotifications] =
    useState(false);

  const nextCursorRef = useRef<string | null>(null);
  const isLoadingMoreRef = useRef(false);

  const refreshNotifications = useCallback(async () => {
    try {
      setIsLoadingNotifications(true);

      nextCursorRef.current = null;
      setHasMoreNotifications(false);

      const response = await apiFetch("/api/notifications", {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to load notifications");
      }

      const data: NotificationsPage = await response.json();

      setNotifications(data.notifications);
      nextCursorRef.current = data.nextCursor;
      setHasMoreNotifications(data.hasMore);
    } catch (error) {
      console.error("Failed to load notifications:", error);
    } finally {
      setIsLoadingNotifications(false);
    }
  }, []);

  const loadMoreNotifications = useCallback(async () => {
    if (
      isLoadingMoreRef.current ||
      !hasMoreNotifications ||
      !nextCursorRef.current
    ) {
      return;
    }

    try {
      isLoadingMoreRef.current = true;
      setIsLoadingMoreNotifications(true);

      const cursor = nextCursorRef.current;

      const response = await apiFetch(
        `/api/notifications?before=${encodeURIComponent(cursor)}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to load older notifications");
      }

      const data: NotificationsPage = await response.json();

      setNotifications((previous) => {
        const existingIds = new Set(
          previous.map((notification) => notification.id)
        );

        const newNotifications = data.notifications.filter(
          (notification) => !existingIds.has(notification.id)
        );

        return [...previous, ...newNotifications];
      });

      nextCursorRef.current = data.nextCursor;
      setHasMoreNotifications(data.hasMore);
    } catch (error) {
      console.error("Failed to load older notifications:", error);
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMoreNotifications(false);
    }
  }, [hasMoreNotifications]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    const socket = getSocket();

    const handleNewNotification = (payload: unknown) => {
      if (!payload || typeof payload !== "object") return;

      const event = payload as {
        notification?: AppNotification;
        userId?: string;
        id?: string;
        type?: string;
      };

      const notification =
        event.notification ?? (payload as AppNotification);

      if (!notification.id || !notification.type) return;

      setNotifications((previous) => {
        if (
          previous.some(
            (item) => item.id === notification.id
          )
        ) {
          return previous;
        }

        return [notification, ...previous];
      });
    };

    socket.on("newNotification", handleNewNotification);

    return () => {
      socket.off("newNotification", handleNewNotification);
    };
  }, []);

  const markNotificationAsRead = useCallback(
    async (id: string) => {
      const response = await apiFetch(
        `/api/notifications/${id}/read`,
        {
          method: "PATCH",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to mark notification as read");
      }

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === id
            ? { ...notification, isRead: true }
            : notification
        )
      );
    },
    []
  );

  const markChatNotificationsAsRead = useCallback(
    async (chatId: string) => {
      const unreadNotifications = notifications.filter(
        (notification) =>
          notification.type === "CHAT" &&
          !notification.isRead &&
          notification.data?.chatId === chatId
      );

      if (unreadNotifications.length === 0) return;

      const results = await Promise.allSettled(
        unreadNotifications.map((notification) =>
          markNotificationAsRead(notification.id)
        )
      );

      const failedCount = results.filter(
        (result) => result.status === "rejected"
      ).length;

      if (failedCount > 0) {
        console.error(
          `Failed to mark ${failedCount} chat notification(s) as read`
        );
      }
    },
    [notifications, markNotificationAsRead]
  );

  const unreadNotifications = useMemo(
    () => notifications.filter(
      (notification) => !notification.isRead
    ),
    [notifications]
  );

  const unreadNotificationCount = unreadNotifications.filter(
    (notification) => notification.type !== "CHAT"
  ).length;

  const unreadChatNotifications = unreadNotifications.filter(
    (notification) => notification.type === "CHAT"
  );

  const unreadChatCount = unreadChatNotifications.length;

  const unreadByChat = useMemo(() => {
    const counts: Record<string, number> = {};

    unreadChatNotifications.forEach((notification) => {
      const chatId = notification.data?.chatId;

      if (chatId) {
        counts[chatId] = (counts[chatId] ?? 0) + 1;
      }
    });

    return counts;
  }, [unreadChatNotifications]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadNotificationCount,
        unreadChatCount,
        unreadByChat,
        isLoadingNotifications,
        isLoadingMoreNotifications,
        hasMoreNotifications,
        refreshNotifications,
        loadMoreNotifications,
        markNotificationAsRead,
        markChatNotificationsAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications must be used within a NotificationProvider"
    );
  }

  return context;
}