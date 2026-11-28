const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;

/**
 * Shrinks a photo in the browser before it goes to Supabase Storage.
 *
 * Images are served as-is (next.config `images.unoptimized`), so whatever is uploaded is
 * exactly what a phone downloads. Phone photos straight from the camera weigh 2–5 MB;
 * capped at 1600px and re-encoded as JPEG they land around 200–400 KB.
 *
 * Falls back to the original file whenever the browser can't decode it or the result
 * isn't actually smaller.
 */
export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");

    if (!context) {
      bitmap.close();
      return file;
    }

    // JPEG has no alpha: paint a white backdrop so transparent PNGs don't turn black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  }
}
