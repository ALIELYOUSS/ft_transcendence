
"use client";

import Image from "next/image";
import { Send, ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useChat } from "../chat/ChatContext";
import SlotRecommendationCard, {
  type RecommendedSlot,
} from "./SlotRecommendationCard";

type Message = {
  id: number;
  role: "user" | "model";
  content: string;
  slots?: RecommendedSlot[];
};

const BOT_API_URL = "/api/bot/stream";
const SLOTS_MARKER = "<<<SLOTS>>>";
const STORAGE_KEY = "sidekick-messages";

export default function ChatbotConversation() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isMessagesLoaded, setIsMessagesLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const pendingTextRef = useRef("");
  const assistantIdRef = useRef<number | null>(null);

  // Keep recommendations hidden until the response is completely finished.
  const pendingSlotsRef = useRef<RecommendedSlot[] | null>(null);
  const streamFinishedRef = useRef(false);

  const { goBackToChats } = useChat();

  // Save the conversation to sessionStorage.
  const saveMessages = (updatedMessages: Message[]) => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updatedMessages)
      );
    } catch (error) {
      console.error("SIDEKICK SAVE ERROR:", error);
    }
  };

  // Restore the previous conversation when Sidekick opens.
  useEffect(() => {
    try {
      const savedMessages = sessionStorage.getItem(STORAGE_KEY);

      if (savedMessages) {
        const parsedMessages: unknown = JSON.parse(savedMessages);

        if (Array.isArray(parsedMessages)) {
          setMessages(parsedMessages as Message[]);
        }
      }
    } catch (error) {
      console.error("SIDEKICK RESTORE ERROR:", error);

      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors.
      }
    } finally {
      setIsMessagesLoaded(true);
    }
  }, []);

  // Remove internal slot references such as [S1] from visible text.
  // The backend still receives the original references for card extraction.
  const cleanVisibleText = (text: string) =>
    text.replace(/\s*\[S\d+\]/g, "");

  // Reveal recommendations only after streaming AND typing have finished.
  const revealSlotRecommendations = () => {
    const assistantId = assistantIdRef.current;
    const slots = pendingSlotsRef.current;

    if (assistantId === null || slots === null) return;

    setMessages((previousMessages) => {
      const updatedMessages = previousMessages.map((msg) =>
        msg.id === assistantId ? { ...msg, slots } : msg
      );

      saveMessages(updatedMessages);
      return updatedMessages;
    });

    pendingSlotsRef.current = null;
  };

  const finishStreaming = () => {
    streamFinishedRef.current = true;

    // If all text has already been displayed, reveal the cards now.
    if (pendingTextRef.current.length === 0) {
      revealSlotRecommendations();
    }
  };

  // Typewriter effect: display the assistant's response gradually.
  useEffect(() => {
    if (!isTyping) return;

    const interval = setInterval(() => {
      if (pendingTextRef.current.length === 0) {
        setIsTyping(false);

        if (streamFinishedRef.current) {
          revealSlotRecommendations();
        }

        return;
      }

      const nextCharacters = pendingTextRef.current.slice(0, 2);
      pendingTextRef.current = pendingTextRef.current.slice(2);

      const assistantId = assistantIdRef.current;

      if (assistantId === null) return;

      setMessages((previousMessages) => {
        const updatedMessages = previousMessages.map((msg) =>
          msg.id === assistantId
            ? { ...msg, content: msg.content + nextCharacters }
            : msg
        );

        saveMessages(updatedMessages);
        return updatedMessages;
      });
    }, 20);

    return () => clearInterval(interval);
  }, [isTyping]);

  // Keep the newest message visible.
  useEffect(() => {
    const container = messagesContainerRef.current;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  // Parse and temporarily store slot recommendations.
  // They are NOT displayed here.
  const addSlotRecommendations = (payload: string) => {
    try {
      const parsed: unknown = JSON.parse(payload);

      if (!Array.isArray(parsed)) {
        console.error("Invalid slot recommendations payload:", parsed);
        return;
      }

      pendingSlotsRef.current = parsed as RecommendedSlot[];

      // Handles the unlikely case where the payload arrives after DONE.
      if (
        streamFinishedRef.current &&
        pendingTextRef.current.length === 0
      ) {
        revealSlotRecommendations();
      }
    } catch (error) {
      console.error("Couldn't parse slot recommendations:", error);
    }
  };

  // Handle one complete Server-Sent Event.
  const processEvent = (eventBlock: string) => {
    let eventName = "message";
    let data = "";

    for (const line of eventBlock.split("\n")) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      }

      if (line.startsWith("data:")) {
        data += line.slice(5).trim();
      }
    }

    if (!data) return;

    if (eventName === "error") {
      let errorMessage = data;

      try {
        errorMessage = JSON.parse(data);
      } catch {
        // Keep the original error text if it isn't JSON.
      }

      throw new Error(errorMessage);
    }

    // The backend has finished sending the response.
    if (data === "[DONE]") {
      finishStreaming();
      return;
    }

    let textChunk: string;

    try {
      // The controller JSON-stringifies every yielded string.
      textChunk = JSON.parse(data);
    } catch {
      textChunk = data;
    }

    // The backend sends recommendations after the normal AI response.
    const markerIndex = textChunk.indexOf(SLOTS_MARKER);

    if (markerIndex !== -1) {
      const visibleText = textChunk.slice(0, markerIndex);

      if (visibleText.length > 0) {
        pendingTextRef.current += cleanVisibleText(visibleText);
        setIsTyping(true);
      }

      const slotsPayload = textChunk
        .slice(markerIndex + SLOTS_MARKER.length)
        .trim();

      if (slotsPayload.length > 0) {
        addSlotRecommendations(slotsPayload);
      }

      return;
    }

    // Normal assistant text continues through the typewriter effect.
    pendingTextRef.current += cleanVisibleText(textChunk);

    if (textChunk.length > 0) {
      setIsTyping(true);
    }
  };

  const handleSendMessage = async () => {
    const trimmedMessage = message.trim();

    if (
      !trimmedMessage ||
      isLoading ||
      isTyping ||
      !isMessagesLoaded
    ) {
      return;
    }

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: trimmedMessage,
    };

    const assistantId = Date.now() + 1;

    assistantIdRef.current = assistantId;
    pendingTextRef.current = "";
    pendingSlotsRef.current = null;
    streamFinishedRef.current = false;

    const assistantMessage: Message = {
      id: assistantId,
      role: "model",
      content: "",
    };

    const updatedMessages = [...messages, userMessage];
    const newMessages = [...updatedMessages, assistantMessage];

    setMessages(newMessages);
    saveMessages(newMessages);

    setMessage("");
    setIsLoading(true);

    try {
      const response = await fetch(BOT_API_URL, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: updatedMessages
            .slice(-20)
            .map(({ role, content }) => ({ role, content })),
        }),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      if (!response.body) {
        throw new Error("The server did not return a response stream.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, "\n");

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const eventBlock of events) {
          processEvent(eventBlock);
        }
      }

      // Process any remaining bytes and final event.
      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }

      // Safety fallback if the stream ended without a [DONE] event.
      finishStreaming();
    } catch (error) {
      console.error("Chatbot error:", error);

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";

      pendingTextRef.current = "";
      pendingSlotsRef.current = null;
      streamFinishedRef.current = false;

      setIsTyping(false);

      setMessages((previousMessages) => {
        const updatedMessages = previousMessages.map((msg) =>
          msg.id === assistantId
            ? {
                ...msg,
                content: `Sorry, I couldn't respond. ${errorMessage}`,
                slots: undefined,
              }
            : msg
        );

        saveMessages(updatedMessages);
        return updatedMessages;
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isBusy = isLoading || isTyping;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex h-[88px] shrink-0 items-center gap-3 border-b border-gray-200 px-5 py-4 border-[#333333]">
        <button
          onClick={goBackToChats}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-700 transition hover:bg-gray-100 md:hidden"
          aria-label="Back to conversations"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-[#f8b50e]">
          <Image
            src="/Bot-avatar.png"
            alt="WeMeet Assistant"
            width={44}
            height={44}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-black">
            WeMeet AI
          </h3>

          <p className="truncate text-xs text-gray-400">
            Your personal WeMeet sidekick
          </p>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        <div
          ref={messagesContainerRef}
          className="min-h-0 flex-1 overflow-y-auto px-4 md:px-8"
        >
          {!isMessagesLoaded ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-400">
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 rounded-full bg-[#f8b50e]/10 p-5">
                <Image
                  src="/Bot-avatar.png"
                  alt="WeMeet Assistant"
                  width={80}
                  height={80}
                  className="h-20 w-20 rounded-full object-cover"
                />
              </div>

              <h2 className="text-xl font-semibold text-[#0b0e12]">
                Your next great connection starts here!
              </h2>

              <p className="mt-2 max-w-md px-4 text-sm leading-relaxed text-gray-500">
                Not sure what to do or how to bring people together?
                I'm WeMeet Sidekick, your friendly companion for all
                things social! Whether you need ideas for your next
                meetup, tips for connecting with new people, advice
                on organizing activities, or recommendations for meetups
                that match your interests, I'm here to help. Let's make
                every meetup a little more memorable! 💛
              </p>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-6">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "model" && (
                    <div className="mr-2 mt-1 h-8 w-8 shrink-0 overflow-hidden rounded-full">
                      <Image
                        src="/Bot-avatar.png"
                        alt="WeMeet Assistant"
                        width={32}
                        height={32}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex min-w-0 max-w-[85%] flex-col gap-3">
                    <div
                      className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm ${
                        msg.role === "user"
                          ? "rounded-br-sm bg-[#f8b50e] text-[#0b0e12]"
                          : "rounded-bl-sm bg-gray-100 text-gray-800"
                      }`}
                    >
                      {msg.content ||
                        (isBusy && msg.role === "model" ? "Thinking..." : "")}
                    </div>

                    {msg.role === "model" &&
                      msg.slots &&
                      msg.slots.length > 0 && (
                        <div className="flex flex-col gap-3">
                          {msg.slots.map((slot) => (
                            <SlotRecommendationCard
                              key={slot.id}
                              slot={slot}
                            />
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-gray-100 px-4 py-4 md:px-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="mx-auto flex max-w-3xl items-end gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-2 transition focus-within:border-[#f8b50e] focus-within:bg-white"
          >
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Ask me..."
              rows={1}
              disabled={isBusy || !isMessagesLoaded}
              className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={!message.trim() || isBusy || !isMessagesLoaded}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f8b50e] text-[#0b0e12] transition hover:bg-[#e5a500] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send message"
            >
              <Send size={19} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}




