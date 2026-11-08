import { describe, expect, it } from 'vitest';
import { illustrationElements, illustrationSvg, luminance, mix, SHAPES, tonesFor } from '@/lib/illustrations';

describe('colour helpers', () => {
  it('mixes towards black or white', () => {
    expect(mix('#808080', 1)).toBe('#000000');
    expect(mix('#808080', -1)).toBe('#ffffff');
    expect(mix('#ffffff', 0)).toBe('#ffffff');
  });

  it('computes WCAG luminance', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#ffffff')).toBeCloseTo(1);
  });

  it('draws details lighter on dark garments and darker on light ones', () => {
    expect(luminance(tonesFor('#1e1f24').line)).toBeGreaterThan(luminance('#1e1f24'));
    expect(luminance(tonesFor('#e6decf').line)).toBeLessThan(luminance('#e6decf'));
  });
});

describe('illustrations', () => {
  it('has a drawing for every category the shop sells', () => {
    const categories = ['t-shirts', 'shirts', 'knitwear', 'jackets', 'trousers', 'jeans', 'dresses', 'sneakers', 'boots', 'loafers', 'sandals', 'bags', 'belts', 'hats', 'scarves', 'socks'];
    for (const c of categories) expect(SHAPES[c], c).toBeDefined();
  });

  it('falls back to a generic garment for an unknown category', () => {
    expect(illustrationElements('unknown', '#123456').elements.length).toBeGreaterThan(0);
  });

  it('outlines very light garments so they stay visible on the chalk background', () => {
    const { elements } = illustrationElements('t-shirts', '#fafaf7');
    expect(elements[0]!.attrs.stroke).toBeDefined();
  });

  it('renders a standalone, escaped SVG document', () => {
    const svg = illustrationSvg('shirts', '#2b3350', 'Shirt <"quoted">');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain('stroke-width="2"');
    expect(svg).toContain('&lt;&quot;quoted&quot;>');
    expect(svg).not.toContain('strokeWidth');
  });
});
