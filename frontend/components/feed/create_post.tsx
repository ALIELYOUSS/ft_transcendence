"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, Play, User, X } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface CreatePostProps {
  onCreatePost: (
    post: { caption: string; images: File[] },
    onProgress: (percent: number) => void
  ) => void | Promise<void>;
}

export const CreatePost: React.FC<CreatePostProps> = ({
  onCreatePost,
}) => {
  const notify = useToast();
  const [caption, setCaption] = useState("");
  const [images, setImages] = useState<File  | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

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
      notify("Please select an image before creating a post.");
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
          : "Could not create your post. Please try again."
      );
    } finally {
      setIsSubmitting(false);
      setProgress(0);
    }
  };

  return (
    <div className="w-full bg-white rounded-2xl p-4 shadow-sm border border-stone-100 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#6B3F00] flex items-center justify-center shrink-0">
          <User className="w-5 h-5 text-white stroke-[2.5]" />
        </div>

        <textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          placeholder="Write a caption for your photo..."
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
                alt="Selected image"
                className="w-full h-auto max-h-[600px] object-contain rounded-xl"
              />

              <button
                type="button"
                onClick={handleRemoveImage}
                disabled={isSubmitting}
                aria-label="Remove image"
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
            <span>Photo</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-black bg-amber-500 hover:bg-amber-600 active:bg-amber-700 disabled:opacity-50 transition shadow-xs"
        >
          <span>{isSubmitting ? "Posting..." : "Post"}</span>
          <Play className="w-3 h-3 fill-current" />
        </button>
      </div>
    </div>
  );
};