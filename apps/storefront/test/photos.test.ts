import { describe, expect, it } from 'vitest';
import { photoSrcSet, photoUrl } from '@/lib/photos';

const RAW = 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?ixid=abc123&ixlib=rb-4.1.0';

describe('photoUrl', () => {
  it('asks the CDN for a 3:4 image padded with white, keeping the photo id parameters', () => {
    const url = new URL(photoUrl(RAW, 640));
    expect(url.searchParams.get('w')).toBe('640');
    expect(url.searchParams.get('h')).toBe('853');
    expect(url.searchParams.get('fit')).toBe('fill');
    expect(url.searchParams.get('fill-color')).toBe('ffffff');
    expect(url.searchParams.get('auto')).toBe('format');
    expect(url.searchParams.get('ixid')).toBe('abc123');
  });

  it('leaves other URLs and local paths untouched', () => {
    expect(photoUrl('/images/shoe.webp', 640)).toBe('/images/shoe.webp');
    expect(photoUrl('https://example.com/a.jpg', 640)).toBe('https://example.com/a.jpg');
  });

  it('offers several widths for responsive loading', () => {
    const set = photoSrcSet(RAW);
    expect(set.split(', ')).toHaveLength(6);
    expect(set).toContain(' 240w'); // small cards (e.g. the editorial block on the home page)
    expect(set).toContain(' 1280w');
  });
});
