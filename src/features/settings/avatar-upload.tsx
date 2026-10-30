"use client";

import { guard, isNetFailure, isNetworkError } from "@/lib/net/guard";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { toast } from "sonner";
import { CameraIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { AVATAR_MAX_INPUT_BYTES, AVATAR_SIZE, AVATAR_TYPES, avatarExtension, squareCrop } from "@/lib/image/square";
import { createClient } from "@/lib/supabase/client";
import { removeAvatar, setAvatar } from "./avatar-actions";

/** Cuts the middle square, scales it down and re-encodes it (WebP, or JPEG where WebP is unavailable). EXIF is dropped. */
async function prepare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { sx, sy, side } = squareCrop(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(AVATAR_SIZE, side);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const blob = (await encode("image/webp", 0.86)) ?? (await encode("image/jpeg", 0.88));
  if (!blob) throw new Error("encode failed");
  return blob;
}

/** Profile picture picker for Settings: shows the current picture (or initials), uploads a new one, or removes it. */
export function AvatarUpload({ name, userId, url }: { name: string; userId: string; url: string | null }) {
  const { t } = useT("settings");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(url);
  const [busy, startTransition] = useTransition();
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?";

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) return void toast.error(t("profile.photoBadType"));
    if (file.size > AVATAR_MAX_INPUT_BYTES) return void toast.error(t("profile.photoTooBig"));
    startTransition(async () => {
      try {
        const blob = await prepare(file);
        const path = `${userId}/avatar-${crypto.randomUUID()}.${avatarExtension(blob.type)}`;
        const { error } = await createClient().storage.from("avatars").upload(path, blob, { contentType: blob.type, cacheControl: "3600" });
        if (error) throw error;
        const res = await guard(() => setAvatar(path));
        if (!res.ok) throw isNetFailure(res) ? new TypeError("Failed to fetch") : new Error(res.error);
        setPreview(URL.createObjectURL(blob));
        toast.success(t("profile.photoSaved"));
        router.refresh();
      } catch (error) {
        toast.error(isNetworkError(error) ? t("common:errors.offline") : t("profile.photoFailed"));
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  };

  const remove = () =>
    startTransition(async () => {
      const res = await guard(() => removeAvatar());
      if (!res.ok) return void toast.error(isNetFailure(res) ? t(res.error) : t("profile.photoFailed"));
      setPreview(null);
      toast.success(t("profile.photoRemoved"));
      router.refresh();
    });

  return (
    <div className="flex items-center gap-4">
      <Avatar className="size-20 ring-1 ring-border">
        {preview && <AvatarImage src={preview} alt="" className="object-cover" />}
        <AvatarFallback className="bg-primary/15 text-xl font-semibold text-primary">{initials}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-medium">{t("profile.photo")}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <CameraIcon aria-hidden="true" />}
            {t("profile.change")}
          </Button>
          {preview && (
            <Button type="button" variant="ghost" size="lg" disabled={busy} onClick={remove}>
              <Trash2Icon aria-hidden="true" />
              {t("profile.remove")}
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t("profile.photoHint")}</p>
        <input ref={input} type="file" accept={AVATAR_TYPES.join(",")} className="sr-only" tabIndex={-1} aria-label={t("profile.change")} onChange={(e) => pick(e.target.files?.[0])} />
      </div>
    </div>
  );
}
