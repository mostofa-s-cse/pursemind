/** The centered square of a width x height image: where to start cutting and how long the side is. */
export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 2), side };
}

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Largest file we will even try to read; the result is resized to a few tens of KB. */
export const AVATAR_MAX_INPUT_BYTES = 8 * 1024 * 1024;
export const AVATAR_SIZE = 384;

/** Extension for the bucket path, from the type of the encoded image. */
export const avatarExtension = (type: string) => (type === "image/webp" ? "webp" : type === "image/png" ? "png" : "jpg");
