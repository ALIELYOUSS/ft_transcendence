"use client";

import { useEffect } from "react";
import { connectSocket, disconnectSocket } from "@/lib/socket";

export function SocketPresence({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    connectSocket();

    return () => {
      disconnectSocket();
    };
  }, []);

  return <>{children}</>;
}
