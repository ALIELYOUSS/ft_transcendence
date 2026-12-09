import React from "react";
import { User } from "lucide-react";

interface CommentProps {
  username: string;
  text: string;
}

export const Comment: React.FC<CommentProps> = ({
  username,
  text,
}) => {
  return (
    <div className="py-2">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-[#6B3F00] flex items-center justify-center shrink-0">
          <User className="w-4 h-4 text-white" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-800 leading-relaxed break-words [overflow-wrap:anywhere]">
            <span className="font-bold text-gray-900 mr-2">
              {username}
            </span>
            {text}
          </p>
        </div>
      </div>
    </div>
  );
};