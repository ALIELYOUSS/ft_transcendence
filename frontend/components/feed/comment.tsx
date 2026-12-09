import React from "react";
import { User } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";




interface CommentProps {
  username: string;
  text: string;
  userId?: string;
  avatarUrl?: string | null;
}

export const Comment: React.FC<CommentProps> = ({
  username,
  text,
  userId,
  avatarUrl,
}) => {
  const router = useRouter();

  const initials = username
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const openProfile = () => {
    if (userId) {
      router.push(`/profile/${userId}`);
    }
  };

  return (
    <div className="py-2">
      <div className="flex items-start gap-3">
        {userId ? (
          <Link
            href={`/profile/${userId}`}
            aria-label={`View ${username}'s profile`}
            className="w-8 h-8 rounded-full overflow-hidden bg-[#6B3F00] flex items-center justify-center shrink-0"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${username}'s avatar`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-white">
                {initials || <User className="w-4 h-4" />}
              </span>
            )}
          </Link>
        ) : (
          <div className="w-8 h-8 rounded-full overflow-hidden bg-[#6B3F00] flex items-center justify-center shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${username}'s avatar`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-white">
                {initials || <User className="w-4 h-4" />}
              </span>
            )}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-800 leading-relaxed break-words [overflow-wrap:anywhere]">
            {userId ? (
              <Link
                href={`/profile/${userId}`}
                className="font-bold text-gray-900 mr-2 hover:text-amber-700"
              >
                {username}
              </Link>
            ) : (
              <span className="font-bold text-gray-900 mr-2">
                {username}
              </span>
            )}
            {text}
          </p>
        </div>
      </div>
    </div>
  );
};