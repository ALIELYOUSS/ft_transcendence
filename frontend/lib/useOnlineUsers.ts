"use client";

import { useEffect, useState } from "react";
import { connectSocket } from "./socket";

function getUserId(payload: unknown): string | null {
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

export function useOnlineUsers(): Set<string> {
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    const socket = connectSocket();

    const handleOnlineUsers = (userIds: unknown) => {
      if (Array.isArray(userIds)) {
        setOnlineUserIds(
          new Set(
            userIds.filter(
              (userId): userId is string => typeof userId === "string",
            ),
          ),
        );
      }
    };

    const updateUserStatus = (payload: unknown, isOnline: boolean) => {
      const userId = getUserId(payload);
      if (!userId) return;

      setOnlineUserIds((previous) => {
        const next = new Set(previous);
        if (isOnline) {
          next.add(userId);
        } else {
          next.delete(userId);
        }
        return next;
      });
    };

    const requestOnlineUsers = () => {
      socket.emit("getOnlineUsers");
    };

    const handleUserOnline = (payload: unknown) =>
      updateUserStatus(payload, true);
    const handleUserOffline = (payload: unknown) =>
      updateUserStatus(payload, false);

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

  return onlineUserIds;
}
