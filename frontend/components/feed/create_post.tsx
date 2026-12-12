"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, Play, User, X } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import Link from "next/link";
import { getMyProfile } from "@/lib/profile";
import { useT } from "@/lib/i18n/client";

interface CreatePostProps {
  onCreatePost: (
    post: { caption: string; images: File[] },
    onProgress: (percent: number) => void
  ) => void | Promise<void>;
}

interface CurrentUserInfo {
  id: string;
  username: string;
  avatarUrl: string | null;
}

export const CreatePost: React.FC<CreatePostProps> = ({
  onCreatePost,
}) => {
  const t = useT();
  const notify = useToast();
  const [caption, setCaption] = useState("");
  const [images, setImages] = useState<File  | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [me, setMe] = useState<CurrentUserInfo | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    getMyProfile()
      .then((profile) => {
        if (active) {
          setMe({
            id: profile.id,
            username: profile.username,
            avatarUrl: profile.avatarUrl,
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!images) {
      setPreviews([]);
      return;
    }

    const url = URL.createObjectURL(images);
    setPreviews([url]);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [images]);

  const initials = me
    ? me.username
        .split(/[\s._-]+/)
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  const handlePhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (
  event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;


    setImages(file);
    event.target.value = "";
  };

    
  const handleRemoveImage = () => {
    setImages(null);
  };

  const handleSubmit = async () => {
    if (!images) {
      notify(t("feed.selectImage"));
      return;
    }

    try {
      setIsSubmitting(true);
      setProgress(0);
      //passing setProgress so the upload can update the bar
      await onCreatePost(
        {
          caption: caption.trim(),
          images: images ? [images] : [],
        },
        setProgress
      );

      setCaption("");
      setImages(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Error creating post:", error);
      notify(
        error instanceof Error && error.message
          ? error.message
          : t("feed.createFailed")
      );
    } finally {
      setIsSubmitting(false);
      setProgress(0);
    }
  };

  return (
    <div className="w-full bg-white rounded-2xl p-4 shadow-sm border border-stone-100 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {me ? (
          <Link
            href={`/profile/${me.id}`}
            aria-label={t("feed.goToProfile")}
            title={`@${me.username}`}
            className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-active"
          >            
            {me.avatarUrl ? (
              <img
                src={me.avatarUrl}
                alt={`${me.username}'s avatar`}
                className="size-full object-cover"              
              />
            ) : (
              <span className="text-sm font-semibold">{initials}</span>            )}
          </Link>
        ) : (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-active">
            <User className="size-5 stroke-[2.5]" />
          </div>
        )}

        <textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          placeholder={t("feed.captionPlaceholder")}
          rows={2}
          maxLength={2000}
          disabled={isSubmitting}
          className="w-full py-2.5 px-4 text-xs sm:text-sm font-medium bg-[#F8F7F4] border border-stone-200/50 text-[#54483B] placeholder-[#A09383] rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500/40 transition resize-none"
        />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleImageChange}
        className="hidden"
      />

      {previews.length > 0 && (
        <div className="grid grid-cols-1 gap-3">
          {previews.map((preview) => (
            <div key={preview} className="relative">
              <img
                src={preview}
                alt={t("feed.selectedImage")}
                className="w-full h-auto max-h-[600px] object-contain rounded-xl"
              />

              <button
                type="button"
                onClick={handleRemoveImage}
                disabled={isSubmitting}
                aria-label={t("feed.removeImage")}
                className="absolute top-2 right-2 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {images && (
        <p className="text-xs text-gray-500">
          1/1 photo selected
        </p>
      )}

      {/*progress bar */}
      {isSubmitting && images && (
        <div>
          <div className="h-2 w-full rounded-full bg-gray-100">
            <div
              className="h-2 rounded-full bg-amber-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-gray-500">{progress}%</p>
        </div>
      )}

      <hr className="border-gray-100" />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePhotoClick}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-stone-700 bg-[#F5F3EE] hover:bg-stone-200/60 transition disabled:opacity-50"
          >
            <Camera className="w-3.5 h-3.5 text-stone-600" />
            <span>{t("feed.photo")}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-black bg-amber-500 hover:bg-amber-600 active:bg-amber-700 disabled:opacity-50 transition shadow-xs"
        >
          <span>{isSubmitting ? t("feed.posting") : t("feed.post")}</span>
          <Play className="w-3 h-3 fill-current" />
        </button>
      </div>
    </div>
  );
};