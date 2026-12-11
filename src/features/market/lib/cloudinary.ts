// Cloudinary serves resized copies when a transformation is put in the URL, so list thumbnails never need the
// full-size mockup. Non-Cloudinary URLs are returned untouched.
export function sizedImage(url: string | null | undefined, px: number): string {
  if (!url) return "";
  if (!/\/\/res\.cloudinary\.com\//.test(url) || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/w_${px},h_${px},c_fill,q_auto,f_auto/`);
}

/** Width-bounded copy that keeps the aspect ratio (no crop): hero/gallery photos. Never upscales. */
export function fitImage(url: string | null | undefined, width: number): string {
  if (!url) return "";
  if (!/\/\/res\.cloudinary\.com\//.test(url) || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/w_${width},c_limit,q_auto,f_auto/`);
}
