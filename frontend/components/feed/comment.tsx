
import React from "react";
import { User, Reply, Heart } from "lucide-react";

interface CommentProps {
  id: string;
  username: string;
  text: string;
  likesCount: number;
  isLiked: boolean;
  likeLoadingId: string | null;
  replies: {
    id: string;
    username: string;
    text: string;
    likesCount: number;
    isLiked: boolean;
  }[];
  onReply: (commentId: string) => void;
  onLike: (commentId: string) => void;
}

export const Comment: React.FC<CommentProps> = ({
  id,
  username,
  text,
  likesCount,
  isLiked,
  likeLoadingId,
  replies,
  onReply,
  onLike,
}) => {
  return (
    <div className="py-2">
      {/* Main comment */}
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-[#6B3F00] flex items-center justify-center shrink-0">
          <User className="w-4 h-4 text-white" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-800 leading-relaxed break-words [overflow-wrap:anywhere]">            <span className="font-bold text-gray-900 mr-2">
              {username}
            </span>
            {text}
          </p>

         <div className="flex items-center gap-4 mt-1">
          <button
            onClick={() => onLike(id)}
            disabled={likeLoadingId === id}
            className={`flex items-center gap-1 text-xs ${
              isLiked
                ? "text-red-500"
                : "text-gray-500 hover:text-red-500"
            } disabled:opacity-50`}
          >
            <Heart
              className="w-3.5 h-3.5"
              fill={isLiked ? "currentColor" : "none"}
            />
            {likesCount}
          </button>

          <button
            onClick={() => onReply(id)}
            className="text-xs text-gray-500 hover:text-amber-600"
          >
            <Reply className="w-3 h-3 inline mr-1" />
            Reply
          </button>
        </div>
        </div>
      </div>

      {/* Replies */}
      {replies.length > 0 && (
        <div className="ml-11 mt-2 border-l-2 border-gray-100 pl-3">
          {replies.map((reply) => (
            <div key={reply.id} className="flex items-start gap-2 py-2">
              <div className="w-6 h-6 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <User className="w-3 h-3 text-amber-700" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-800 leading-relaxed break-words [overflow-wrap:anywhere]">
                  <span className="font-bold text-gray-900 mr-2">
                    {reply.username}
                  </span>
                  {reply.text}
                </p>

                <button
                  onClick={() => onLike(reply.id)}
                  disabled={likeLoadingId === reply.id}
                  className={`flex items-center gap-1 text-xs mt-1 ${
                    reply.isLiked
                      ? "text-red-500"
                      : "text-gray-500 hover:text-red-500"
                  } disabled:opacity-50`}
                >
                  <Heart
                    className="w-3.5 h-3.5"
                    fill={reply.isLiked ? "currentColor" : "none"}
                  />
                  {reply.likesCount}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};