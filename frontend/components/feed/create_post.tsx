"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, Play, User, X } from "lucide-react";

interface CreatePostProps {
  onCreatePost: (
    post: { caption: string; images: File[] },
    onProgress: (percent: number) => void
  ) => void | Promise<void>;
}

export const CreatePost: React.FC<CreatePostProps> = ({
  onCreatePost,
}) => {
  const [caption, setCaption] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0); // 🆕 change 2

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urls = images.map((image) => URL.createObjectURL(image));
    setPreviews(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [images]);

  const handlePhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles = Array.from(event.target.files || []);

    if (selectedFiles.length === 0) return;

    const validFiles: File[] = [];

    for (const file of selectedFiles) {
      if (!file.type.startsWith("image/")) {
        alert(`${file.name} is not an image.`);
        continue;
      }

      if (file.size > 5 * 1024 * 1024) {
        alert(`${file.name} exceeds the 5MB limit.`);
        continue;
      }

      validFiles.push(file);
    }

    const remainingSlots = 10 - images.length;
    const filesToAdd = validFiles.slice(0, remainingSlots);

    if (validFiles.length > remainingSlots) {
      alert("You can upload a maximum of 10 images per post.");
    }

    setImages((previousImages) => [
      ...previousImages,
      ...filesToAdd,
    ]);

    event.target.value = "";
  };

  const handleRemoveImage = (index: number) => {
    setImages((previousImages) =>
      previousImages.filter((_, i) => i !== index)
    );
  };

  const handleSubmit = async () => {
    if (!caption.trim() && images.length === 0) {
      alert("Please write something or select an image.");
      return;
    }

    try {
      setIsSubmitting(true);
      setProgress(0);

      //passing setProgress so the upload can update the bar
      await onCreatePost(
        {
          caption: caption.trim(),
          images,
        },
        setProgress
      );

      setCaption("");
      setImages([]);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Error creating post:", error);
      alert(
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
          placeholder="Share a photo, text, or propose a meetup..."
          rows={2}
          disabled={isSubmitting}
          className="w-full py-2.5 px-4 text-xs sm:text-sm font-medium bg-[#F8F7F4] border border-stone-200/50 text-[#54483B] placeholder-[#A09383] rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500/40 transition resize-none"
        />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleImageChange}
        className="hidden"
      />

      {previews.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {previews.map((preview, index) => (
            <div key={preview} className="relative">
              <img
                src={preview}
                alt={`Selected image ${index + 1}`}
                className="w-full h-36 object-cover rounded-xl"
              />

              <button
                type="button"
                onClick={() => handleRemoveImage(index)}
                disabled={isSubmitting}
                aria-label={`Remove image ${index + 1}`}
                className="absolute top-2 right-2 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {images.length > 0 && (
        <p className="text-xs text-gray-500">
          {images.length}/10 photos selected
        </p>
      )}

      {/*progress bar */}
      {isSubmitting && images.length > 0 && (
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
            disabled={isSubmitting || images.length >= 10}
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