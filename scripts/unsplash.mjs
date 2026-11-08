#!/usr/bin/env node
/**
 * Product photos from Unsplash (Unsplash License: free to use, commercial included, no permission needed).
 *
 *   node scripts/unsplash.mjs search            → .cache/unsplash/candidates.json + sheet.html (to review by eye)
 *   node scripts/unsplash.mjs resolve <ids…>    → prints manifest entries for chosen photo ids
 *
 * Needs UNSPLASH_ACCESS_KEY in .env (free key from unsplash.com/developers). The key is never committed.
 * Following the Unsplash API guidelines, images are hotlinked from images.unsplash.com and every photo is credited.
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));
const KEY = process.env.UNSPLASH_ACCESS_KEY;
if (!KEY) {
  console.error('UNSPLASH_ACCESS_KEY is missing. Create a free key at https://unsplash.com/developers and add it to .env');
  process.exit(1);
}

/** Search terms per shoe in the catalogue (template name → queries). */
export const QUERIES = {
  'Leather low-top': ['white leather sneakers', 'minimal leather sneakers'],
  'Canvas court sneaker': ['canvas sneakers', 'white canvas shoes'],
  'Suede runner': ['suede sneakers', 'retro running shoes'],
  'Mesh trail sneaker': ['trail running shoes', 'mesh sneakers'],
  'Lace-up work boot': ['leather work boots', 'lace up boots'],
  'Chelsea boot': ['chelsea boots'],
  'Hiking-sole boot': ['hiking boots women'],
  'Penny loafer': ['penny loafers', 'leather loafers'],
  'Ballet flat': ['ballet flats'],
  'Leather derby': ['derby shoes', 'brown leather shoes'],
  'Leather slide sandal': ['leather slides', 'leather sandals'],
  'Platform sandal': ['platform sandals'],
};

const BRANDS = /nike|adidas|converse|vans|puma|reebok|jordan|asics|new balance|timberland|martens|ugg|fila|skechers|gucci|louis vuitton|chanel|balenciaga|yeezy|crocs|birkenstock|clarks|veja|on running|hoka|salomon|common projects|golden goose/i;

async function api(pathname) {
  const res = await fetch(`https://api.unsplash.com${pathname}`, {
    headers: { Authorization: `Client-ID ${KEY}`, 'Accept-Version': 'v1' },
  });
  if (!res.ok) throw new Error(`Unsplash ${pathname} answered ${res.status}: ${await res.text()}`);
  return res.json();
}

async function search() {
  const out = path.join(root, '.cache', 'unsplash');
  mkdirSync(out, { recursive: true });
  const candidates = [];
  for (const [product, queries] of Object.entries(QUERIES)) {
    for (const q of queries) {
      const data = await api(`/search/photos?query=${encodeURIComponent(q)}&per_page=20&content_filter=high&order_by=relevant`);
      for (const p of data.results) {
        const text = `${p.description ?? ''} ${p.alt_description ?? ''} ${(p.tags ?? []).map((t) => t.title).join(' ')}`;
        if (p.premium || p.plus || BRANDS.test(text)) continue; // Unsplash+ is not free; no other brands' shoes
        if (candidates.some((c) => c.id === p.id)) continue;
        candidates.push({
          product,
          query: q,
          id: p.id,
          thumb: p.urls.small,
          raw: p.urls.raw,
          color: p.color,
          alt: p.alt_description,
          photographer: p.user.name,
          photographerUrl: p.user.links.html,
          page: p.links.html,
          width: p.width,
          height: p.height,
        });
      }
    }
  }
  writeFileSync(path.join(out, 'candidates.json'), JSON.stringify(candidates, null, 2));
  const html =
    '<!doctype html><meta charset="utf-8"><style>body{font:12px sans-serif;margin:8px}h2{margin:16px 0 6px}div{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}figure{margin:0}img{width:100%;height:160px;object-fit:contain;background:#f2f3f6}figcaption{height:30px;overflow:hidden}</style>' +
    Object.keys(QUERIES)
      .map((product) => {
        const items = candidates.filter((c) => c.product === product);
        return `<h2>${product}</h2><div>${items.map((c) => `<figure><img src="${c.thumb}"><figcaption><b>${c.id}</b> ${c.photographer}</figcaption></figure>`).join('')}</div>`;
      })
      .join('');
  writeFileSync(path.join(out, 'sheet.html'), html);
  console.log(`${candidates.length} candidates → .cache/unsplash/sheet.html`);
}

/** Manifest entries for chosen ids; also registers the download with Unsplash, as their guidelines ask. */
async function resolve(ids) {
  const entries = [];
  for (const id of ids) {
    const p = await api(`/photos/${id}`);
    await fetch(p.links.download_location, { headers: { Authorization: `Client-ID ${KEY}` } }).catch(() => {});
    entries.push({
      id: p.id,
      image: p.urls.raw,
      alt: p.alt_description ?? '',
      photographer: p.user.name,
      photographerUrl: `${p.user.links.html}?utm_source=fadenwerk&utm_medium=referral`,
      page: `${p.links.html}?utm_source=fadenwerk&utm_medium=referral`,
    });
  }
  console.log(JSON.stringify(entries, null, 2));
}

const [command, ...args] = process.argv.slice(2);
if (command === 'search') await search();
else if (command === 'resolve') await resolve(args);
else console.log('Usage: node scripts/unsplash.mjs search | resolve <id…>');
