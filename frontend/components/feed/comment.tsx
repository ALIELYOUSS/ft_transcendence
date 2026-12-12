
import React from "react";
import { User } from "lucide-react";
import Link from "next/link";

interface CommentProps {
  username: string;
  text: string;
  userId?: string;
  avatarUrl?: string | null;
  createdAt?: string;
}

import { useT } from "@/lib/i18n/client";

export const Comment: React.FC<CommentProps> = ({
  username,
  text,
  userId,
  avatarUrl,
  createdAt
}) => {
  const t = useT();
  const initials = username
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const avatar = (
    <>
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-xs font-semibold text-gray-900">
          {initials || <User className="size-4" />}
        </span>
      )}
    </>
  );

  return (
    <div className="flex items-start gap-2">
      {userId ? (
        <Link
          href={`/profile/${userId}`}
          aria-label={t("people.viewProfile", { name: username })}
          className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-active"
        >
          {avatar}
        </Link>
      ) : (
        <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-active">
          {avatar}
        </div>
      )}

      <div className="min-w-0 flex-1 rounded-xl bg-[#F8F7F4] px-3 py-2">
        {userId ? (
          <Link href={`/profile/${userId}`} className="text-xs font-bold text-gray-900 hover:text-amber-700">
            {username}
          </Link>
        ) : (
          <p className="text-xs font-bold text-gray-900">{username}</p>
        )}

        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">
          {text}
        </p>
        {createdAt && (
          <p className="mt-1 text-[0.625rem] text-gray-400">
            {new Date(createdAt).toLocaleString(t("meta.locale"), {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        )}
      </div>
    </div>
  );
};
