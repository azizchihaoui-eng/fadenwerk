/** Widths offered in srcset; the browser picks one for the layout size and screen density. */
export const PHOTO_WIDTHS = [240, 320, 480, 640, 960, 1280] as const;

/**
 * URL of a product photo at a given width, always 3:4.
 * Unsplash images are resized by their CDN (imgix): the whole shoe is kept and padded with white
 * to 3:4, so differently shaped photos all sit in the same frame as the illustrations.
 */
export function photoUrl(url: string, width: number): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url; // a local path
  }
  if (parsed.hostname !== 'images.unsplash.com') return url;
  parsed.searchParams.set('w', String(width));
  parsed.searchParams.set('h', String(Math.round((width * 4) / 3)));
  parsed.searchParams.set('fit', 'fill');
  parsed.searchParams.set('fill', 'solid');
  parsed.searchParams.set('fill-color', 'ffffff');
  parsed.searchParams.set('q', '75');
  parsed.searchParams.set('auto', 'format');
  return parsed.toString();
}

export function photoSrcSet(url: string): string {
  return PHOTO_WIDTHS.map((w) => `${photoUrl(url, w)} ${w}w`).join(', ');
}
