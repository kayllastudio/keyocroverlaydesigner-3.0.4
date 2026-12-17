export const SUPPORTED_VIDEO_EXTENSIONS = [
  "mp4",
  "mov",
  "avi",
  "mpeg",
  "mpg",
  "mkv",
  "webm",
  "m4v",
  "wmv",
  "flv",
  "3gp",
  "ts",
  "mts",
  "ogv",
] as const;

export const SUPPORTED_IMAGE_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "bmp",
  "gif",
  "avif",
] as const;

export const MEDIA_FILE_ACCEPT = [
  ...SUPPORTED_VIDEO_EXTENSIONS.map((ext) => `.${ext}`),
  ...SUPPORTED_IMAGE_EXTENSIONS.map((ext) => `.${ext}`),
  "video/*",
  "image/*",
].join(",");

export function classifyMediaFile(
  fileName: string,
  mimeType: string
): "video" | "image" {
  const mime = (mimeType || "").toLowerCase().trim();
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "image";

  const ext = fileName.split(".").pop()?.toLowerCase().trim() || "";
  if ((SUPPORTED_VIDEO_EXTENSIONS as readonly string[]).includes(ext)) {
    return "video";
  }
  return "image";
}
