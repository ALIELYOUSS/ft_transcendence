"use client";

import Image from "next/image";
import { Send, ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useChat } from "../chat/ChatContext"

type Message = {
  id: number;
  role: "user" | "model";
  content: string;
};

const BOT_API_URL = "/api/bot/stream";

export default function ChatbotConversation() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const pendingTextRef = useRef("");
  const assistantIdRef = useRef<number | null>(null);
  const { goBackToChats } = useChat();

  useEffect(() => {
    if (!isTyping) return;

    const interval = setInterval(() => {
      if (pendingTextRef.current.length === 0) {
        setIsTyping(false);
        return;
      }

      const nextCharacters = pendingTextRef.current.slice(0, 2);
      pendingTextRef.current = pendingTextRef.current.slice(2);

      const assistantId = assistantIdRef.current;

      if (assistantId === null) return;

      setMessages((previousMessages) =>
        previousMessages.map((msg) =>
          msg.id === assistantId
            ? { ...msg, content: msg.content + nextCharacters }
            : msg
        )
      );
    }, 20);

    return () => clearInterval(interval);
  }, [isTyping]);

  useEffect(() => {
    const container = messagesContainerRef.current;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    const trimmedMessage = message.trim();

    if (!trimmedMessage || isLoading || isTyping) return;

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: trimmedMessage,
    };

    const assistantId = Date.now() + 1;

    assistantIdRef.current = assistantId;
    pendingTextRef.current = "";

    const assistantMessage: Message = {
      id: assistantId,
      role: "model",
      content: "",
    };

    const updatedMessages = [...messages, userMessage];

    setMessages([...updatedMessages, assistantMessage]);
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
          }

          throw new Error(errorMessage);
        }

        if (data === "[DONE]") return;

        let textChunk: string;

        try {
          textChunk = JSON.parse(data);
        } catch {
          textChunk = data;
        }

        pendingTextRef.current += textChunk;

        if (textChunk.length > 0) {
          setIsTyping(true);
        }
      };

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

      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }
    } catch (error) {
      console.error("Chatbot error:", error);

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";

      pendingTextRef.current = "";
      setIsTyping(false);

      setMessages((previousMessages) =>
        previousMessages.map((msg) =>
          msg.id === assistantId
            ? {
                ...msg,
                content: `Sorry, I couldn't respond. ${errorMessage}`,
              }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const isBusy = isLoading || isTyping;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex  h-[88px] shrink-0  items-center gap-3 border-b border-gray-200 px-5 py-4 border-[#333333]">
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
        {messages.length === 0 ? (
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

                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm ${
                    msg.role === "user"
                      ? "rounded-br-sm bg-[#f8b50e] text-[#0b0e12]"
                      : "rounded-bl-sm bg-gray-100 text-gray-800"
                  }`}
                >
                  {msg.content ||
                    (isBusy && msg.role === "model" ? "Thinking..." : "")}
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
            disabled={isBusy}
            className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={!message.trim() || isBusy}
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




