
import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;
let refreshInProgress = false;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      withCredentials: true,
      autoConnect: false,
    });

    socket.on("disconnect", async (reason) => {
      if (reason !== "io server disconnect") return;

      if (refreshInProgress) return;

      refreshInProgress = true;

      try {
        const response = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
        });

        if (response.ok && socket === currentSocket) {
          currentSocket.connect();
        }
      } catch (error) {
        console.error("Unable to refresh socket session:", error);
      } finally {
        refreshInProgress = false;
      }
    });

    const currentSocket = socket;
  }

  return socket;
}

export function connectSocket(): Socket {
  const currentSocket = getSocket();

  if (!currentSocket.connected && !refreshInProgress) {
    currentSocket.connect();
  }

  return currentSocket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}