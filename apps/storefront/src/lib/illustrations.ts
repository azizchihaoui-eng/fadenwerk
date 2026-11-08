/**
 * Generated product illustrations (placeholder until photos are chosen).
 * Each garment is a few flat shapes on a 300×400 (3:4) canvas, drawn in the product colour.
 *   base  = garment colour
 *   shade = slightly darker (collars, cuffs, waistbands)
 *   sole  = off-white rubber / leather sole
 *   line  = seams and details (stroke)
 *   dash  = stitching (dashed stroke)
 */
export type Tone = 'base' | 'shade' | 'sole' | 'line' | 'dash' | 'strap';

export type ShapePart =
  | { tone: Tone; d: string; evenOdd?: boolean }
  | { tone: Tone; circle: [cx: number, cy: number, r: number] };

export interface Shape {
  parts: ShapePart[];
  /** Optional rotation for the whole drawing. */
  rotate?: number;
}

const tee: Shape = {
  parts: [
    { tone: 'base', d: 'M96 118 L128 100 C138 112 162 112 172 100 L204 118 L244 152 L222 188 L204 176 L204 322 C170 330 130 330 96 322 L96 176 L78 188 L56 152 Z' },
    { tone: 'shade', d: 'M128 100 C138 118 162 118 172 100 L166 98 C158 108 142 108 134 98 Z' },
    { tone: 'line', d: 'M168 150 h22 v24 h-22 Z' },
    { tone: 'dash', d: 'M98 312 C130 320 170 320 202 312 M80 182 L60 152 M220 182 L240 152' },
  ],
};

const shirt: Shape = {
  parts: [
    { tone: 'base', d: 'M102 108 L136 94 L150 112 L164 94 L198 108 L232 128 L252 292 L224 296 L206 180 L206 334 L94 334 L94 180 L76 296 L48 292 L68 128 Z' },
    { tone: 'shade', d: 'M136 94 L150 112 L164 94 L174 104 L150 128 L126 104 Z' },
    { tone: 'shade', d: 'M48 278 L76 282 L76 296 L48 292 Z M252 278 L224 282 L224 296 L252 292 Z' },
    { tone: 'line', d: 'M150 124 L150 334 M112 150 h22 v20 h-22' },
    { tone: 'line', circle: [156, 150, 2.5] },
    { tone: 'line', circle: [156, 190, 2.5] },
    { tone: 'line', circle: [156, 230, 2.5] },
    { tone: 'line', circle: [156, 270, 2.5] },
    { tone: 'line', circle: [156, 310, 2.5] },
  ],
};

const knit: Shape = {
  parts: [
    { tone: 'base', d: 'M102 110 L132 98 C140 112 160 112 168 98 L198 110 L232 130 L250 294 L224 298 L206 184 L206 330 L94 330 L94 184 L76 298 L50 294 L68 130 Z' },
    { tone: 'shade', d: 'M94 310 L206 310 L206 330 L94 330 Z M50 280 L76 284 L76 298 L50 294 Z M250 280 L224 284 L224 298 L250 294 Z' },
    { tone: 'shade', d: 'M132 98 C140 114 160 114 168 98 L162 96 C156 106 144 106 138 96 Z' },
    { tone: 'line', d: 'M136 140 C126 170 146 190 136 220 C126 250 146 270 136 300 M164 140 C174 170 154 190 164 220 C174 250 154 270 164 300' },
  ],
};

const jacket: Shape = {
  parts: [
    { tone: 'base', d: 'M98 104 L134 90 L150 120 L166 90 L202 104 L238 126 L256 298 L226 302 L208 186 L210 338 L90 338 L92 186 L74 302 L44 298 L62 126 Z' },
    { tone: 'shade', d: 'M134 90 L150 120 L166 90 L180 98 L156 170 L150 162 L144 170 L120 98 Z' },
    { tone: 'line', d: 'M150 164 L150 338 M106 252 h32 M162 252 h32 M166 192 h22 v18 h-22 Z' },
    { tone: 'line', circle: [158, 206, 3] },
    { tone: 'line', circle: [158, 250, 3] },
    { tone: 'line', circle: [158, 294, 3] },
    { tone: 'dash', d: 'M46 286 L74 290 M254 286 L226 290 M92 326 L208 326' },
  ],
};

const trousers: Shape = {
  parts: [
    { tone: 'base', d: 'M104 86 L196 86 L206 334 L164 334 L150 168 L136 334 L94 334 Z' },
    { tone: 'shade', d: 'M104 86 L196 86 L197 104 L103 104 Z' },
    { tone: 'line', d: 'M150 104 L150 160 M121 120 L114 328 M179 120 L186 328 M106 108 C118 120 124 128 126 140 M194 108 C182 120 176 128 174 140' },
  ],
};

const jeans: Shape = {
  parts: [
    { tone: 'base', d: 'M104 86 L196 86 L208 334 L164 334 L150 170 L136 334 L92 334 Z' },
    { tone: 'shade', d: 'M104 86 L196 86 L197 104 L103 104 Z' },
    { tone: 'dash', d: 'M106 108 C116 126 128 132 136 134 M194 108 C184 126 172 132 164 134 M94 322 L136 322 M164 322 L206 322 M160 104 C160 140 156 152 150 162' },
    { tone: 'line', d: 'M150 104 L150 162' },
    { tone: 'line', circle: [136, 134, 2.5] },
    { tone: 'line', circle: [164, 134, 2.5] },
  ],
};

const dress: Shape = {
  parts: [
    { tone: 'base', d: 'M122 86 L134 86 C140 104 160 104 166 86 L178 86 L184 150 C200 200 218 270 230 334 L70 334 C82 270 100 200 116 150 Z' },
    { tone: 'shade', d: 'M116 150 L184 150 L187 166 L113 166 Z' },
    { tone: 'line', d: 'M132 172 L112 330 M150 172 L150 330 M168 172 L188 330' },
  ],
};

// Side view, heel on the left: heel counter, ankle collar, tongue with laces, toe box on the right.
const sneaker: Shape = {
  parts: [
    { tone: 'base', d: 'M60 270 L60 212 C60 198 70 190 84 192 L110 198 C120 200 128 194 134 186 L150 172 C160 164 172 166 178 176 L204 216 C232 224 256 236 258 256 L258 270 Z' },
    { tone: 'shade', d: 'M60 270 L60 212 C60 198 70 190 84 192 L92 194 C86 218 86 246 92 270 Z' },
    { tone: 'shade', d: 'M204 216 C232 224 256 236 258 256 L258 262 C238 262 218 252 206 236 Z' },
    { tone: 'sole', d: 'M54 266 L262 266 C262 280 256 288 244 288 L68 288 C58 288 54 280 54 266 Z' },
    { tone: 'line', d: 'M154 184 L174 198 M146 194 L166 208 M138 204 L158 218 M98 238 C132 232 170 236 204 250' },
    { tone: 'dash', d: 'M62 276 L252 276' },
  ],
};

const boot: Shape = {
  parts: [
    { tone: 'base', d: 'M92 108 L164 108 L166 224 C190 230 222 236 238 244 C252 250 258 260 258 272 L92 272 Z' },
    { tone: 'shade', d: 'M86 270 L262 270 L262 292 L86 292 Z' },
    { tone: 'shade', d: 'M92 108 L92 94 L112 94 L112 108 Z' },
    { tone: 'line', d: 'M144 124 L164 132 M144 146 L164 154 M144 168 L164 176 M144 190 L164 198 M144 212 L164 220' },
    { tone: 'dash', d: 'M94 264 L256 264' },
  ],
};

const loafer: Shape = {
  parts: [
    { tone: 'base', d: 'M56 254 C60 232 84 226 112 226 L196 222 C230 222 252 236 256 256 L256 268 L56 268 Z' },
    { tone: 'shade', d: 'M52 266 L260 266 L258 280 L54 280 Z' },
    { tone: 'shade', d: 'M168 230 L206 228 L206 244 L168 246 Z' },
    { tone: 'line', d: 'M150 224 C176 236 210 240 232 236' },
  ],
};

const sandal: Shape = {
  parts: [
    { tone: 'sole', d: 'M60 262 C60 248 80 240 110 240 L210 240 C240 240 256 250 256 264 L256 272 L60 272 Z' },
    { tone: 'base', d: 'M92 246 C104 206 154 200 172 246 L158 246 C148 222 116 222 106 246 Z' },
    { tone: 'base', d: 'M180 246 C190 222 216 222 228 246 L216 246 C210 234 198 234 192 246 Z' },
    { tone: 'shade', d: 'M56 270 L260 270 L258 286 L58 286 Z' },
  ],
};

const bag: Shape = {
  parts: [
    { tone: 'strap', d: 'M114 170 C114 104 186 104 186 170' },
    { tone: 'base', d: 'M84 168 L216 168 L230 334 L70 334 Z' },
    { tone: 'shade', d: 'M84 168 L216 168 L217 184 L83 184 Z' },
    { tone: 'line', d: 'M110 230 L190 230 L194 290 L106 290 Z' },
    { tone: 'dash', d: 'M76 322 L224 322' },
  ],
};

const belt: Shape = {
  rotate: -24,
  parts: [
    { tone: 'base', d: 'M40 186 h196 a15 15 0 0 1 0 30 h-196 Z' },
    { tone: 'shade', d: 'M216 174 h38 v54 h-38 Z M224 182 v38 h22 v-38 Z', evenOdd: true },
    { tone: 'line', circle: [110, 201, 3.5] },
    { tone: 'line', circle: [132, 201, 3.5] },
    { tone: 'line', circle: [154, 201, 3.5] },
    { tone: 'dash', d: 'M44 192 L212 192 M44 210 L212 210' },
  ],
};

const hat: Shape = {
  parts: [
    { tone: 'base', d: 'M92 250 C92 170 120 132 150 132 C180 132 208 170 208 250 Z' },
    { tone: 'shade', d: 'M86 236 L214 236 L214 288 L86 288 Z' },
    { tone: 'shade', circle: [150, 124, 18] },
    { tone: 'line', d: 'M102 242 V282 M118 242 V282 M134 242 V282 M150 242 V282 M166 242 V282 M182 242 V282 M198 242 V282' },
  ],
};

const scarf: Shape = {
  parts: [
    { tone: 'base', d: 'M110 80 L170 80 L178 300 L118 300 Z' },
    { tone: 'shade', d: 'M146 150 L210 172 L192 330 L132 314 Z' },
    { tone: 'line', d: 'M122 300 v18 M132 300 v18 M142 300 v18 M152 300 v18 M162 300 v18 M172 300 v18 M138 318 l-4 16 M150 322 l-4 16 M162 325 l-4 16 M174 328 l-4 16 M186 330 l-4 16' },
  ],
};

const socks: Shape = {
  parts: [
    { tone: 'base', d: 'M118 90 L172 90 L172 250 C172 276 192 286 214 292 C236 298 240 330 214 332 L150 332 C124 332 118 312 118 290 Z' },
    { tone: 'shade', d: 'M118 90 L172 90 L172 124 L118 124 Z' },
    { tone: 'shade', d: 'M214 292 C236 298 240 330 214 332 L198 332 C206 318 206 300 214 292 Z M118 290 C118 312 124 332 150 332 L150 312 C134 312 128 302 128 286 Z' },
    { tone: 'line', d: 'M128 96 V120 M138 96 V120 M148 96 V120 M158 96 V120' },
  ],
};

export const SHAPES: Record<string, Shape> = {
  't-shirts': tee,
  shirts: shirt,
  knitwear: knit,
  jackets: jacket,
  trousers,
  jeans,
  dresses: dress,
  sneakers: sneaker,
  boots: boot,
  loafers: loafer,
  sandals: sandal,
  bags: bag,
  belts: belt,
  hats: hat,
  scarves: scarf,
  socks,
  // category groups
  clothing: shirt,
  shoes: sneaker,
  accessories: bag,
};

// ---------- colour helpers ----------

function parse(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function toHex(rgb: number[]): string {
  return `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Mix a colour towards black (amount > 0) or white (amount < 0). */
export function mix(hex: string, amount: number): string {
  const target = amount > 0 ? 0 : 255;
  const a = Math.abs(amount);
  return toHex(parse(hex).map((c) => c + (target - c) * a));
}

/** Relative luminance 0–1 (WCAG formula). */
export function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const VIEWBOX = { front: '0 0 300 400', detail: '75 110 150 200' } as const;
const INK = '#13141a';

export interface SvgElement {
  tag: 'path' | 'circle' | 'ellipse' | 'rect';
  /** React-style (camelCase) SVG attributes. */
  attrs: Record<string, string | number>;
}

/**
 * Turns a garment into plain SVG elements for one colour. Used by the React component
 * and by the standalone SVG route, so both always draw the same thing.
 */
export function illustrationElements(category: string, colour: string): { elements: SvgElement[]; rotate?: number } {
  const shape = SHAPES[category] ?? SHAPES.clothing!;
  const tones = tonesFor(colour);
  const veryLight = luminance(colour) > 0.72;

  const elements = shape.parts.map((part): SvgElement => {
    const tone = part.tone;
    if ('circle' in part) {
      const [cx, cy, r] = part.circle;
      return { tag: 'circle', attrs: { cx, cy, r, fill: tones[tone] } };
    }
    if (tone === 'strap') {
      return { tag: 'path', attrs: { d: part.d, fill: 'none', stroke: tones.strap, strokeWidth: 10, strokeLinecap: 'round' } };
    }
    if (tone === 'line' || tone === 'dash') {
      return {
        tag: 'path',
        attrs: {
          d: part.d,
          fill: 'none',
          stroke: tones[tone],
          strokeWidth: tone === 'dash' ? 1.5 : 2,
          ...(tone === 'dash' ? { strokeDasharray: '4 4' } : {}),
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        },
      };
    }
    const outlined = tone === 'sole' || (veryLight && tone === 'base');
    return {
      tag: 'path',
      attrs: {
        d: part.d,
        fill: tones[tone],
        ...(part.evenOdd ? { fillRule: 'evenodd' } : {}),
        ...(outlined ? { stroke: INK, strokeOpacity: 0.18, strokeWidth: 1.5 } : {}),
        strokeLinejoin: 'round',
      },
    };
  });
  return { elements, rotate: shape.rotate };
}

export const GROUND_SHADOW: SvgElement = { tag: 'ellipse', attrs: { cx: 150, cy: 352, rx: 92, ry: 9, fill: INK, opacity: 0.07 } };

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Standalone SVG document (600×800) on the chalk background. */
export function illustrationSvg(category: string, colour: string, title: string): string {
  const { elements, rotate } = illustrationElements(category, colour);
  const toTag = (el: SvgElement) =>
    `<${el.tag} ${Object.entries(el.attrs)
      .map(([k, v]) => `${kebab(k)}="${escapeXml(String(v))}"`)
      .join(' ')}/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="${VIEWBOX.front}" role="img" aria-label="${escapeXml(title)}">`,
    `<title>${escapeXml(title)}</title>`,
    '<rect width="300" height="400" fill="#f2f3f6"/>',
    toTag(GROUND_SHADOW),
    `<g${rotate ? ` transform="rotate(${rotate} 150 200)"` : ''}>${elements.map(toTag).join('')}</g>`,
    '</svg>',
  ].join('');
}

export function tonesFor(hex: string): Record<Tone, string> {
  const dark = luminance(hex) < 0.08;
  return {
    base: hex,
    strap: hex,
    shade: dark ? mix(hex, -0.14) : mix(hex, 0.16),
    sole: '#f4f2ec',
    line: dark ? mix(hex, -0.35) : mix(hex, 0.38),
    dash: dark ? mix(hex, -0.3) : mix(hex, 0.3),
  };
}
