"use client";

import { createContext, useCallback, useContext, useEffect, useState, useRef } from "react";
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
    gameId?: string;
    kind?: string;
    postId?: string;
    blogId?: string;
  } | null;
  isRead: boolean;
  createdAt: string;
  actor?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  } | null;
};

type UnreadSummary = {
  unreadNotificationCount: number;
  unreadChatCount: number;
  unreadByChat: Record<string, number>;
};

type NotificationsPage = UnreadSummary & {
  notifications: AppNotification[];
  hasMore: boolean;
  nextCursor: string | null;
};

type NotificationContextType = UnreadSummary & {
  notifications: AppNotification[];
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

function isAppNotification(value: unknown): value is AppNotification {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const notification = value as Partial<AppNotification>;

  return (
    typeof notification.id === "string" &&
    typeof notification.userId === "string" &&
    (typeof notification.actorId === "string" ||
      notification.actorId === null) &&
    typeof notification.type === "string" &&
    typeof notification.action === "string" &&
    typeof notification.title === "string" &&
    typeof notification.message === "string" &&
    typeof notification.isRead === "boolean" &&
    typeof notification.createdAt === "string" &&
    (notification.data === null ||
      (typeof notification.data === "object" &&
        !Array.isArray(notification.data)))
  );
}

export function NotificationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [notifications, setNotifications] = useState<AppNotification[]>(
    [],
  );

  const [unreadNotificationCount, setUnreadNotificationCount] =
    useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [unreadByChat, setUnreadByChat] = useState<
    Record<string, number>
  >({});

  const [isLoadingNotifications, setIsLoadingNotifications] =
    useState(true);
  const [isLoadingMoreNotifications, setIsLoadingMoreNotifications] =
    useState(false);
  const [hasMoreNotifications, setHasMoreNotifications] =
    useState(false);

  const nextCursorRef = useRef<string | null>(null);
  const isLoadingMoreRef = useRef(false);
  const seenNotificationIdsRef = useRef(new Set<string>());
  const liveSocketNotificationsRef = useRef(
    new Map<string, AppNotification>(),
  );
  const notificationRevisionRef = useRef(0);
  const unreadSummaryRevisionRef = useRef(0);
  const refreshRequestIdRef = useRef(0);
  const paginationVersionRef = useRef(0);
  const pendingReadIdsRef = useRef(new Set<string>());
  const pendingChatReadsRef = useRef(new Set<string>());
  const locallyReadIdsRef = useRef(new Set<string>());

  const setUnreadSummary = useCallback((summary: UnreadSummary) => {
    unreadSummaryRevisionRef.current += 1;
    setUnreadNotificationCount(summary.unreadNotificationCount);
    setUnreadChatCount(summary.unreadChatCount);
    setUnreadByChat(summary.unreadByChat);
  }, []);

  const changeUnreadChatSummary = useCallback(
    (chatId: string | undefined, amount: number) => {
      notificationRevisionRef.current += 1;
      setUnreadChatCount((count) => Math.max(0, count + amount));

      if (!chatId) return;

      setUnreadByChat((counts) => {
        const nextCount = Math.max(
          0,
          (counts[chatId] ?? 0) + amount,
        );
        const nextCounts = { ...counts };

        if (nextCount === 0) {
          delete nextCounts[chatId];
        } else {
          nextCounts[chatId] = nextCount;
        }

        return nextCounts;
      });
    },
    [],
  );

  const changeUnreadSummary = useCallback(
    (notification: AppNotification, amount: 1 | -1) => {
      if (notification.isRead) return;

      if (notification.type !== "CHAT") {
        notificationRevisionRef.current += 1;
        setUnreadNotificationCount((count) =>
          Math.max(0, count + amount),
        );
        return;
      }

      changeUnreadChatSummary(
        notification.data?.chatId,
        amount,
      );
    },
    [changeUnreadChatSummary],
  );

  const refreshNotifications = useCallback(async () => {
    const requestId = ++refreshRequestIdRef.current;
    paginationVersionRef.current += 1;

    try {
      setIsLoadingNotifications(true);
      nextCursorRef.current = null;
      setHasMoreNotifications(false);

      let data: NotificationsPage;

      while (true) {
        const revisionAtRequestStart = notificationRevisionRef.current;
        const response = await apiFetch("/notifications", {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to load notifications");
        }

        data = await response.json();

        if (requestId !== refreshRequestIdRef.current) return;
        if (revisionAtRequestStart === notificationRevisionRef.current) {
          break;
        }
      }

      const serverNotificationIds = new Set(
        data.notifications.map((notification) => notification.id),
      );
      const mergedNotifications = new Map<string, AppNotification>();

      data.notifications.forEach((notification) => {
        mergedNotifications.set(notification.id, notification);
        seenNotificationIdsRef.current.add(notification.id);
      });

      for (const [id, notification] of liveSocketNotificationsRef.current) {
        if (serverNotificationIds.has(id)) {
          liveSocketNotificationsRef.current.delete(id);
        } else {
          mergedNotifications.set(id, notification);
        }
      }

      const refreshedNotifications = [...mergedNotifications.values()].sort(
        (left, right) =>
          new Date(right.createdAt).getTime() -
            new Date(left.createdAt).getTime() ||
          right.id.localeCompare(left.id),
      );

      setNotifications(refreshedNotifications);
      setUnreadSummary({
        unreadNotificationCount: data.unreadNotificationCount,
        unreadChatCount: data.unreadChatCount,
        unreadByChat: data.unreadByChat,
      });

      nextCursorRef.current = data.nextCursor;
      setHasMoreNotifications(data.hasMore);
    } catch (error) {
      console.error("Failed to load notifications:", error);
    } finally {
      if (requestId === refreshRequestIdRef.current) {
        setIsLoadingNotifications(false);
      }
    }
  }, [setUnreadSummary]);

  const loadMoreNotifications = useCallback(async () => {
    if (
      isLoadingMoreRef.current ||
      !hasMoreNotifications ||
      !nextCursorRef.current
    ) {
      return;
    }

    const paginationVersion = paginationVersionRef.current;

    try {
      isLoadingMoreRef.current = true;
      setIsLoadingMoreNotifications(true);

      const cursor = nextCursorRef.current;
      const response = await apiFetch(
        `/notifications?before=${encodeURIComponent(cursor)}`,
        {
          method: "GET",
          credentials: "include",
        },
      );

      if (!response.ok) {
        throw new Error("Failed to load older notifications");
      }

      const data: NotificationsPage = await response.json();
      if (paginationVersion !== paginationVersionRef.current) return;

      data.notifications.forEach((notification) => {
        seenNotificationIdsRef.current.add(notification.id);
      });

      setNotifications((previous) => {
        const existingIds = new Set(
          previous.map((notification) => notification.id),
        );
        const newNotifications = data.notifications.filter(
          (notification) => !existingIds.has(notification.id),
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
    void refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    const socket = getSocket();

    const handleNewNotification = (payload: unknown) => {
      if (!payload || typeof payload !== "object") return;

      const event = payload as {
        notification?: AppNotification;
      };

      const notification =
        event.notification ?? payload;

      if (!isAppNotification(notification)) return;
      if (seenNotificationIdsRef.current.has(notification.id)) return;

      seenNotificationIdsRef.current.add(notification.id);
      liveSocketNotificationsRef.current.set(
        notification.id,
        notification,
      );

      setNotifications((previous) => [notification, ...previous]);
      changeUnreadSummary(notification, 1);
    };

    socket.on("newNotification", handleNewNotification);

    return () => {
      socket.off("newNotification", handleNewNotification);
    };
  }, [changeUnreadSummary]);

  const markNotificationAsRead = useCallback(
    async (id: string) => {
      if (pendingReadIdsRef.current.has(id)) return;
      pendingReadIdsRef.current.add(id);

      const notification = notifications.find((item) => item.id === id);
      const summaryRevisionAtRequestStart =
        unreadSummaryRevisionRef.current;

      try {
        const response = await apiFetch(
          `/notifications/${id}/read`,
          {
            method: "PATCH",
            credentials: "include",
          },
        );

        if (!response.ok) {
          if (
            response.status === 404 &&
            notification?.data?.kind === "xo-invite"
          ) {
            setNotifications((previous) =>
              previous.map((item) =>
                item.id === id ? { ...item, isRead: true } : item,
              ),
            );

            const liveNotification =
              liveSocketNotificationsRef.current.get(id);
            if (liveNotification) {
              liveSocketNotificationsRef.current.set(id, {
                ...liveNotification,
                isRead: true,
              });
            }

            if (
              !notification.isRead &&
              !locallyReadIdsRef.current.has(id)
            ) {
              locallyReadIdsRef.current.add(id);
              changeUnreadSummary(notification, -1);
            }
            return;
          }
          throw new Error("Failed to mark notification as read");
        }

        const result: { count: number } = await response.json();

        if (
          result.count === 0 ||
          !notification ||
          summaryRevisionAtRequestStart !==
            unreadSummaryRevisionRef.current
        ) {
          await refreshNotifications();
          return;
        }

        setNotifications((previous) =>
          previous.map((item) =>
            item.id === id ? { ...item, isRead: true } : item,
          ),
        );

        const liveNotification =
          liveSocketNotificationsRef.current.get(id);
        if (liveNotification) {
          liveSocketNotificationsRef.current.set(id, {
            ...liveNotification,
            isRead: true,
          });
        }

        if (
          !notification.isRead &&
          !locallyReadIdsRef.current.has(id)
        ) {
          locallyReadIdsRef.current.add(id);
          changeUnreadSummary(notification, -1);
        }
      } finally {
        pendingReadIdsRef.current.delete(id);
      }
    },
    [changeUnreadSummary, notifications, refreshNotifications],
  );

  const markChatNotificationsAsRead = useCallback(
    async (chatId: string) => {
      if (
        pendingChatReadsRef.current.has(chatId) ||
        (unreadByChat[chatId] ?? 0) === 0
      ) {
        return;
      }

      pendingChatReadsRef.current.add(chatId);
      const summaryRevisionAtRequestStart =
        unreadSummaryRevisionRef.current;

      try {
        const response = await apiFetch(
          `/notifications/chats/${encodeURIComponent(chatId)}/read`,
          {
            method: "PATCH",
            credentials: "include",
          },
        );

        if (!response.ok) {
          throw new Error(
            "Failed to mark chat notifications as read",
          );
        }

        const result: { count: number } = await response.json();

        const unreadForChat = notifications.filter(
          (notification) =>
            notification.type === "CHAT" &&
            !notification.isRead &&
            notification.data?.chatId === chatId,
        );

        unreadForChat.forEach((notification) => {
          locallyReadIdsRef.current.add(notification.id);
        });

        setNotifications((previous) =>
          previous.map((notification) =>
            notification.type === "CHAT" &&
            notification.data?.chatId === chatId
              ? { ...notification, isRead: true }
              : notification,
          ),
        );

        for (const [id, notification] of liveSocketNotificationsRef.current) {
          if (
            notification.type === "CHAT" &&
            notification.data?.chatId === chatId
          ) {
            liveSocketNotificationsRef.current.set(id, {
              ...notification,
              isRead: true,
            });
          }
        }

        if (
          result.count === 0 ||
          summaryRevisionAtRequestStart !==
            unreadSummaryRevisionRef.current
        ) {
          await refreshNotifications();
          return;
        }

        changeUnreadChatSummary(chatId, -result.count);
      } catch (error) {
        console.error(
          `Failed to mark chat ${chatId} notifications as read:`,
          error,
        );
      } finally {
        pendingChatReadsRef.current.delete(chatId);
      }
    },
    [
      changeUnreadChatSummary,
      notifications,
      refreshNotifications,
      unreadByChat,
    ],
  );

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
      "useNotifications must be used within a NotificationProvider",
    );
  }

  return context;
}