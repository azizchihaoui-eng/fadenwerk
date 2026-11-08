import { createElement } from 'react';
import { GROUND_SHADOW, illustrationElements, VIEWBOX } from '@/lib/illustrations';
import { FALLBACK_TONE } from '@/lib/site';

interface ProductVisualProps {
  category: string;
  colour?: string;
  /** "detail" zooms into the middle of the garment, used as a second gallery view. */
  view?: 'front' | 'detail';
  /** Accessible description. Leave out when the visual sits next to the product name. */
  label?: string;
  className?: string;
}

/**
 * Draws a flat, generated illustration of the garment in its colour.
 * Stands in for product photos until the image decision is made; same 3:4 frame, so no layout shift.
 */
export function ProductVisual({ category, colour = FALLBACK_TONE, view = 'front', label, className }: ProductVisualProps) {
  const { elements, rotate } = illustrationElements(category, colour);
  return (
    <svg
      viewBox={VIEWBOX[view]}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {createElement(GROUND_SHADOW.tag, GROUND_SHADOW.attrs)}
      <g transform={rotate ? `rotate(${rotate} 150 200)` : undefined}>
        {elements.map((el, i) => createElement(el.tag, { key: i, ...el.attrs }))}
      </g>
    </svg>
  );
}
