"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { Gamepad2 } from "lucide-react";
import { connectSocket } from "@/lib/socket";
import { useToast } from "@/components/ui/Toast";
import { getCalendarSlots } from "./calendar-api";
import { hasSlotEnded, type CalendarEvent } from "./calendar-utils";
import {
  XO_REMOVED_EVENT,
  XO_UPDATE_EVENT,
  acceptXoGame,
  createXoGame,
  declineXoGame,
  getMyXoGames,
  getXoMates,
  leaveXoGame,
  playXoMove,
  startXoRematch,
  type XoGame,
  type XoMate,
} from "./xo-api";

const primaryButton =
  "rounded-md bg-[#efb92d] px-3 py-2 text-xs font-semibold text-[#282313] hover:bg-[#e7ad1d] disabled:cursor-not-allowed disabled:opacity-50";
const outlineButton =
  "rounded-md border border-[#dfe3ed] px-3 py-2 text-xs font-medium hover:bg-[#f6f7fb] disabled:opacity-50";

function upsert(games: XoGame[], game: XoGame) {
  const rest = games.filter((item) => item.id !== game.id);
  return [game, ...rest];
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong with the XO game.";
}

function statusText(game: XoGame) {
  const other = game.myMark === "X" ? game.opponent : game.host;
  const otherName = other?.username ?? "your opponent";

  if (game.status === "WAITING") {
    const pending = game.invited.filter((person) => !person.declined).map((person) => person.username);
    return `Waiting for ${pending.join(", ") || "an answer"}… the first to accept plays.`;
  }
  if (game.status === "PLAYING") {
    return game.turn === game.myMark ? "Your turn" : `${otherName}'s turn`;
  }
  if (game.status === "FINISHED") {
    if (game.winner === "DRAW") return "Draw!";
    if (game.endReason === "LEFT") {
      return game.winner === game.myMark ? `${otherName} left the game. You win!` : "You left the game.";
    }
    return game.winner === game.myMark ? "You won! 🎉" : `${otherName} won this round.`;
  }
  if (game.endReason === "DECLINED") return "Everyone declined your invitation.";
  if (game.endReason === "EXPIRED") return "This game expired.";
  return "This invitation was cancelled.";
}

function XoBoard({ game, disabled, onPlay }: { game: XoGame; disabled: boolean; onPlay: (index: number) => void }) {
  const canPlay = game.status === "PLAYING" && game.turn === game.myMark && !disabled;

  return (
    <div className="mx-auto grid w-full max-w-[264px] grid-cols-3 gap-2" role="grid" aria-label="XO board">
      {game.board.map((cell, index) => {
        const inWinLine = game.winLine?.includes(index) ?? false;
        return (
          <button
            key={index}
            type="button"
            aria-label={cell ? `Square ${index + 1}: ${cell}` : `Play square ${index + 1}`}
            disabled={!canPlay || cell !== null}
            onClick={() => onPlay(index)}
            className={`grid aspect-square place-items-center rounded-lg border text-4xl font-bold transition-colors ${
              inWinLine
                ? "border-[#e8a70c] bg-[rgb(239_185_45/0.18)]"
                : "border-[#ece5dc] bg-[#f8f8f6]"
            } ${canPlay && cell === null ? "cursor-pointer hover:bg-[#fff6dc]" : "cursor-default"} ${
              cell === "X" ? "text-[#d99a00]" : "text-[#3c64c8]"
            }`}
          >
            {cell}
          </button>
        );
      })}
    </div>
  );
}

export function XoPanel() {
  const notify = useToast();
  const searchParams = useSearchParams();
  const requestedSlotId = searchParams.get("slotId");
  const requestedGameId = searchParams.get("gameId");
  const invitationRefs = useRef(new Map<string, HTMLLIElement>());

  const [games, setGames] = useState<XoGame[]>([]);
  const [slots, setSlots] = useState<CalendarEvent[]>([]);
  const [slotId, setSlotId] = useState("");
  const [mates, setMates] = useState<XoMate[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initial load: my games and the Slots I can play in (joined or hosted, not ended).
  useEffect(() => {
    let active = true;

    Promise.all([getMyXoGames(), getCalendarSlots()])
      .then(([myGames, calendar]) => {
        if (!active) return;
        setGames(myGames);
        const playable = calendar.events.filter(
          (event) =>
            (event.isJoined || event.user.id === calendar.currentUserId) && !hasSlotEnded(event)
        );
        setSlots(playable);
        const preferred = playable.find((event) => event.id === requestedSlotId) ?? playable[0];
        setSlotId(preferred?.id ?? "");
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorText(loadError));
      });

    return () => {
      active = false;
    };
  }, [requestedSlotId]);

  // Live updates from the server.
  useEffect(() => {
    const socket = connectSocket();

    const onUpdate = (game: XoGame) => {
      setGames((previous) => {
        if (game.myRole === "invited" && !previous.some((item) => item.id === game.id)) {
          notify(`${game.host.username} invited you to play XO`);
        }
        return upsert(previous, game);
      });
    };
    const onRemoved = ({ id, reason }: { id: string; reason?: string }) => {
      setGames((previous) => previous.filter((item) => item.id !== id));
      if (reason === "TAKEN") notify("Someone else already joined that XO game");
    };

    socket.on(XO_UPDATE_EVENT, onUpdate);
    socket.on(XO_REMOVED_EVENT, onRemoved);
    return () => {
      socket.off(XO_UPDATE_EVENT, onUpdate);
      socket.off(XO_REMOVED_EVENT, onRemoved);
    };
  }, [notify]);

  // Slot mates for the chosen Slot.
  useEffect(() => {
    if (!slotId) return;
    let active = true;

    getXoMates(slotId)
      .then((list) => {
        if (!active) return;
        setMates(list);
        setSelected([]);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorText(loadError));
      });

    return () => {
      active = false;
    };
  }, [slotId]);

  const invitations = useMemo(() => games.filter((game) => game.myRole === "invited"), [games]);
  useEffect(() => {
    if (!requestedGameId) return;

    const invitation = invitationRefs.current.get(requestedGameId);
    if (!invitation) return;

    invitation.scrollIntoView({ behavior: "smooth", block: "center" });
    invitation.focus({ preventScroll: true });
  }, [invitations, requestedGameId]);

  // The game I play or host; a live one wins over an old finished one.
  const current = useMemo(() => {
    const mine = games.filter((game) => game.myRole === "host" || game.myRole === "opponent");
    return (
      mine.find((game) => game.status === "PLAYING") ??
      mine.find((game) => game.status === "WAITING") ??
      mine[0] ??
      null
    );
  }, [games]);

  async function run<T>(action: () => Promise<T>, onDone?: (result: T) => void) {
    setIsBusy(true);
    setError(null);
    try {
      const result = await action();
      onDone?.(result);
    } catch (actionError) {
      setError(errorText(actionError));
    } finally {
      setIsBusy(false);
    }
  }

  const keepGame = (game: XoGame) => setGames((previous) => upsert(previous, game));
  const dropGame = (id: string) => () => setGames((previous) => previous.filter((game) => game.id !== id));

  const opponentName = (game: XoGame) =>
    (game.myMark === "X" ? game.opponent?.username : game.host.username) ?? "Opponent";

  return (
    <section
      aria-labelledby="xo-title"
      className="mt-4 rounded-[20px] border border-[#ece5dc] bg-white p-4 text-[#252a37] sm:p-5"
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-[rgb(239_185_45/0.14)] text-[#a87300]">
          <Gamepad2 size={18} />
        </span>
        <div className="min-w-0">
          <h2 id="xo-title" className="text-sm font-semibold">XO with your Slot mates</h2>
          <p className="text-[11px] text-[#767d8d]">Invite people from a Slot you joined. The first to accept plays.</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}

      {invitations.length > 0 && (
        <ul className="mb-4 space-y-2">
          {invitations.map((game) => (
            <li
              key={game.id}
              ref={(element) => {
                if (element) invitationRefs.current.set(game.id, element);
                else invitationRefs.current.delete(game.id);
              }}
              tabIndex={game.id === requestedGameId ? -1 : undefined}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#efb92d] bg-[rgb(239_185_45/0.06)] px-3 py-2.5 ${
                game.id === requestedGameId ? "ring-2 ring-[#d99a00] ring-offset-2" : ""
              }`}
            >
              <p className="min-w-0 text-xs">
                <span className="font-semibold">{game.host.username}</span> invited you to play XO
                <span className="text-[#767d8d]"> · {game.slotTitle}</span>
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className={outlineButton}
                  disabled={isBusy}
                  onClick={() => run(() => declineXoGame(game.id), dropGame(game.id))}
                >
                  Decline
                </button>
                <button
                  type="button"
                  className={primaryButton}
                  disabled={isBusy || current?.status === "PLAYING"}
                  onClick={() => run(() => acceptXoGame(game.id), keepGame)}
                >
                  Accept
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {current ? (
        <div className="rounded-md border border-[#ece5dc] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <p>
              <span className="font-semibold text-[#d99a00]">X</span> {current.host.username}
              <span className="mx-2 text-[#767d8d]">vs</span>
              <span className="font-semibold text-[#3c64c8]">O</span>{" "}
              {current.opponent?.username ?? "…"}
            </p>
            <p className="text-[#767d8d]">{current.slotTitle}</p>
          </div>

          <p
            role="status"
            className={`mb-3 text-center text-sm font-semibold ${
              current.status === "PLAYING" && current.turn === current.myMark ? "text-[#a87300]" : ""
            }`}
          >
            {statusText(current)}
          </p>

          {current.status !== "WAITING" && current.status !== "CANCELLED" && (
            <XoBoard
              game={current}
              disabled={isBusy}
              onPlay={(index) => run(() => playXoMove(current.id, index), keepGame)}
            />
          )}

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {current.status === "FINISHED" && current.endReason !== "LEFT" && (
              <button
                type="button"
                className={primaryButton}
                disabled={isBusy}
                onClick={() => run(() => startXoRematch(current.id), keepGame)}
              >
                New round
              </button>
            )}
            {current.status === "PLAYING" && confirmLeave ? (
              <div role="alert" className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <span>Leave the game? {opponentName(current)} wins.</span>
                <button type="button" className={outlineButton} disabled={isBusy} onClick={() => setConfirmLeave(false)}>
                  Stay
                </button>
                <button
                  type="button"
                  className="rounded-md border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  disabled={isBusy}
                  onClick={() => {
                    setConfirmLeave(false);
                    run(() => leaveXoGame(current.id), dropGame(current.id));
                  }}
                >
                  Leave
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={current.status === "PLAYING" ? "rounded-md border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50" : outlineButton}
                disabled={isBusy}
                onClick={() => {
                  // Leaving a running game asks first (in the panel, not a browser popup).
                  if (current.status === "PLAYING") {
                    setConfirmLeave(true);
                    return;
                  }
                  run(() => leaveXoGame(current.id), dropGame(current.id));
                }}
              >
                {current.status === "WAITING" ? "Cancel invitation" : current.status === "PLAYING" ? "Leave game" : "Close"}
              </button>
            )}
          </div>
        </div>
      ) : slots.length === 0 ? (
        <p className="rounded-md bg-[#f8f8f6] px-3 py-3 text-xs text-[#767d8d]">
          Join or create a Slot first, then you can invite its members to a game.
        </p>
      ) : (
        <div className="space-y-3 rounded-md bg-[#f8f8f6] p-3">
          <label className="block text-xs font-semibold">
            Slot
            <select
              value={slotId}
              onChange={(event) => setSlotId(event.target.value)}
              className="mt-1 block w-full rounded-md border border-[#ece5dc] bg-white px-2 py-2 text-xs font-normal"
            >
              {slots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.title} · {slot.date} {slot.start}
                </option>
              ))}
            </select>
          </label>

          <fieldset>
            <legend className="mb-1 text-xs font-semibold">Invite</legend>
            {mates.length === 0 ? (
              <p className="text-xs text-[#767d8d]">Nobody else joined this Slot yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {mates.map((mate) => {
                  const checked = selected.includes(mate.id);
                  return (
                    <label
                      key={mate.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                        checked ? "border-[#e8a70c] bg-[#fff6dc] font-semibold" : "border-[#ece5dc] bg-white"
                      } ${mate.busy ? "opacity-60" : ""}`}
                    >
                      <input
                        type="checkbox"
                        className="accent-[#efb92d]"
                        checked={checked}
                        onChange={() =>
                          setSelected((previous) =>
                            checked ? previous.filter((id) => id !== mate.id) : [...previous, mate.id]
                          )
                        }
                      />
                      {mate.username}
                      {mate.busy && <span className="text-[10px] text-[#767d8d]">in a game</span>}
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          <div className="flex justify-end">
            <button
              type="button"
              className={primaryButton}
              disabled={isBusy || !slotId || selected.length === 0}
              onClick={() => run(() => createXoGame(slotId, selected), keepGame)}
            >
              {isBusy ? "Sending…" : `Invite to XO${selected.length > 1 ? ` (${selected.length})` : ""}`}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
