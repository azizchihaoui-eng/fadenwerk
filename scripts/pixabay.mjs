#!/usr/bin/env node
/**
 * Product photos from Pixabay (Pixabay Content License: free for commercial use, no attribution required;
 * we credit anyway). Pixabay doesn't allow hotlinking, so chosen photos are downloaded into the shop.
 *
 *   node scripts/pixabay.mjs search             → .cache/pixabay/candidates.json + sheet.html (review by eye)
 *   node scripts/pixabay.mjs fetch <id…>         → apps/storefront/public/photos/pixabay-<id>-{480,960}.webp,
 *                                                 prints manifest entries for product-photos.json
 *
 * Needs PIXABAY_API_KEY in .env (never committed). Search results are cached for 24 hours, as Pixabay asks.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));
const KEY = process.env.PIXABAY_API_KEY;
if (!KEY) {
  console.error('PIXABAY_API_KEY is missing. Log in at pixabay.com/api/docs to see your key, then add it to .env');
  process.exit(1);
}

/** Products still without photos (template name → search terms). */
export const QUERIES = {
  'Merino crew tee': ['grey t-shirt isolated'],
  'Striped boat-neck top': ['striped shirt isolated'],
  'Garment-dyed tee': ['black t-shirt isolated'],
  'Henley top': ['henley shirt'],
  'Loopback sweatshirt': ['sweatshirt isolated'],
  'Zip hoodie': ['hoodie isolated'],
  'Flannel check shirt': ['plaid shirt isolated'],
  'Denim western shirt': ['denim shirt isolated'],
  'Camp-collar shirt': ['short sleeve shirt isolated'],
  'Cotton knit polo': ['polo shirt isolated'],
  'Mohair-blend vest': ['knitted vest isolated'],
  'Cashmere-blend turtleneck': ['turtleneck isolated'],
  'Rib-knit cardigan': ['cardigan isolated'],
  'Canvas work jacket': ['work jacket isolated'],
  'Quilted liner jacket': ['quilted jacket isolated'],
  'Unstructured linen blazer': ['blazer isolated'],
  'Fleece zip jacket': ['fleece jacket isolated'],
  'Packable rain shell': ['raincoat isolated'],
  'Denim trucker jacket': ['denim jacket isolated'],
  'Carpenter trousers': ['work trousers isolated'],
  'Pleated wool trousers': ['trousers isolated'],
  'Utility cargo trousers': ['cargo pants isolated'],
  'Linen drawstring shorts': ['shorts isolated'],
  'Straight selvedge jeans': ['jeans isolated'],
  'Poplin shirt dress': ['shirt dress isolated'],
  'Pleated midi skirt': ['pleated skirt isolated'],
  'Denim work skirt': ['denim skirt isolated'],
  'Knit midi dress': ['knitted dress isolated'],
  'Canvas court sneaker': ['canvas sneakers isolated'],
  'Penny loafer': ['loafers isolated'],
  'Hiking-sole boot': ['hiking boots isolated'],
  'Canvas tote': ['tote bag isolated'],
  'Roll-top backpack': ['backpack isolated'],
  'Leather bucket bag': ['leather handbag isolated'],
  'Crossbody pouch': ['crossbody bag isolated'],
  'Bucket hat': ['bucket hat isolated'],
  'Silk-blend bandana': ['bandana isolated'],
  'Ribbed socks, 3-pack': ['socks isolated'],
  'Leather card holder': ['leather wallet isolated'],
};

const BRANDS = /levi|nike|adidas|zara|h&m|uniqlo|gucci|chanel|louis vuitton|prada|dior|converse|vans|puma|supreme|north face|patagonia/i;
const cacheDir = path.join(root, '.cache', 'pixabay');
mkdirSync(cacheDir, { recursive: true });
const DAY = 24 * 60 * 60 * 1000;

/** GET the Pixabay API, served from the 24-hour cache when possible. */
async function api(params) {
  const cacheFile = path.join(cacheDir, `q-${Buffer.from(JSON.stringify(params)).toString('base64url')}.json`);
  if (existsSync(cacheFile) && Date.now() - statSync(cacheFile).mtimeMs < DAY) return JSON.parse(readFileSync(cacheFile, 'utf8'));
  const url = new URL('https://pixabay.com/api/');
  url.search = new URLSearchParams({ key: KEY, image_type: 'photo', safesearch: 'true', ...params }).toString();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pixabay answered ${res.status}: ${await res.text()}`);
  const data = await res.json();
  writeFileSync(cacheFile, JSON.stringify(data));
  return data;
}

async function search() {
  const candidates = [];
  for (const [product, queries] of Object.entries(QUERIES)) {
    for (const q of queries) {
      const data = await api({ q, per_page: '20', category: 'fashion' });
      for (const h of data.hits) {
        if (BRANDS.test(h.tags)) continue;
        // webformatURL links are temporary and refuse local pages; the CDN preview works at 640px too
        candidates.push({ product, id: String(h.id), thumb: h.previewURL.replace('_150.', '_640.'), tags: h.tags, user: h.user, page: h.pageURL });
      }
    }
  }
  writeFileSync(path.join(cacheDir, 'candidates.json'), JSON.stringify(candidates, null, 2));
  const html =
    '<!doctype html><meta charset="utf-8"><style>body{font:12px sans-serif;margin:8px}h2{margin:16px 0 6px}div{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}figure{margin:0}img{width:100%;height:160px;object-fit:contain;background:#f2f3f6}figcaption{height:30px;overflow:hidden}</style>' +
    Object.keys(QUERIES)
      .map((product) => {
        const items = candidates.filter((c) => c.product === product);
        return `<h2>${product}</h2><div>${items.map((c) => `<figure><img src="${c.thumb}"><figcaption><b>${c.id}</b> ${c.user}</figcaption></figure>`).join('')}</div>`;
      })
      .join('');
  writeFileSync(path.join(cacheDir, 'sheet.html'), html);
  console.log(`${candidates.length} candidates → .cache/pixabay/sheet.html`);
}

/** Downloads the chosen photos, pads them to 3:4 on white and saves two WebP sizes. */
async function fetchPhotos(ids) {
  const outDir = path.join(root, 'apps', 'storefront', 'public', 'photos');
  mkdirSync(outDir, { recursive: true });
  const entries = [];
  for (const id of ids) {
    const { hits } = await api({ id });
    const h = hits[0];
    if (!h) throw new Error(`No Pixabay photo ${id}`);
    const source = Buffer.from(await (await fetch(h.largeImageURL)).arrayBuffer());
    for (const width of [480, 960]) {
      await sharp(source)
        .flatten({ background: '#ffffff' }) // cut-outs come as transparent PNGs
        .resize({ width, height: Math.round((width * 4) / 3), fit: 'contain', background: '#ffffff' })
        .webp({ quality: 78 })
        .toFile(path.join(outDir, `pixabay-${id}-${width}.webp`));
    }
    entries.push({
      id: `pixabay-${id}`,
      image: `/photos/pixabay-${id}.webp`,
      alt: '',
      photographer: h.user,
      photographerUrl: `https://pixabay.com/users/${h.user}-${h.user_id}/`,
      page: h.pageURL,
      source: 'pixabay',
    });
  }
  console.log(JSON.stringify(entries, null, 2));
}

const [command, ...args] = process.argv.slice(2);
if (command === 'search') await search();
else if (command === 'fetch') await fetchPhotos(args);
else console.log('Usage: node scripts/pixabay.mjs search | fetch <id…>');
