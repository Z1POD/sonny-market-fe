// Cloudinary serves resized copies when a transformation is put in the URL, so list thumbnails never need the
// full-size mockup. Non-Cloudinary URLs are returned untouched.
export function sizedImage(url: string | null | undefined, px: number): string {
  if (!url) return "";
  if (!/\/\/res\.cloudinary\.com\//.test(url) || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/w_${px},h_${px},c_fill,q_auto,f_auto/`);
}
