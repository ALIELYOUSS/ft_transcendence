import { apiFetch } from "@/lib/api";
import { tNow } from "@/lib/i18n/config";

export type XoMark = "X" | "O";
export type XoStatus = "WAITING" | "PLAYING" | "FINISHED" | "CANCELLED";
export type XoEndReason = "WIN" | "DRAW" | "LEFT" | "DECLINED" | "CANCELLED" | "EXPIRED";
export type XoPlayer = { id: string; username: string; avatarUrl: string | null };
export type XoMate = XoPlayer & { busy: boolean };

export type XoGame = {
  id: string;
  slotId: string;
  slotTitle: string;
  status: XoStatus;
  board: (XoMark | null)[];
  turn: XoMark;
  winner: XoMark | "DRAW" | null;
  winLine: number[] | null;
  endReason: XoEndReason | null;
  host: XoPlayer;
  opponent: XoPlayer | null;
  invited: (XoPlayer & { declined: boolean })[];
  myMark: XoMark | null;
  myRole: "host" | "opponent" | "invited" | "closed";
  updatedAt: string;
};

// Socket events sent by the backend (see backend/src/slots/xo/xo.service.ts).
export const XO_UPDATE_EVENT = "slotXo:update";
export const XO_REMOVED_EVENT = "slotXo:removed";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(`/slots/xo${path}`, init);
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "message" in payload
        ? (payload as { message: unknown }).message
        : null;
    throw new Error(
      typeof message === "string"
        ? message
        : Array.isArray(message)
          ? message.join(". ")
          : tNow("xo.error")
    );
  }
  return payload as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const getMyXoGames = () => request<XoGame[]>("/mine");
export const getXoMates = (slotId: string) =>
  request<XoMate[]>(`/slot/${encodeURIComponent(slotId)}/mates`);
export const createXoGame = (slotId: string, inviteeIds: string[]) =>
  post<XoGame>("", { slotId, inviteeIds });
export const acceptXoGame = (gameId: string) => post<XoGame>(`/${gameId}/accept`);
export const declineXoGame = (gameId: string) => post<{ declined: boolean }>(`/${gameId}/decline`);
export const playXoMove = (gameId: string, index: number) => post<XoGame>(`/${gameId}/move`, { index });
export const startXoRematch = (gameId: string) => post<XoGame>(`/${gameId}/rematch`);
export const leaveXoGame = (gameId: string) => post<{ left: boolean }>(`/${gameId}/leave`);
