#!/usr/bin/env node
/**
 * Product photos from Unsplash (Unsplash License: free to use, commercial included, no permission needed).
 *
 *   node scripts/unsplash.mjs search [shoes|garments|home] ["Product name"] → .cache/unsplash/candidates-<set>.json + sheet-<set>.html (review by eye)
 *   node scripts/unsplash.mjs resolve <ids…>    → prints manifest entries for chosen photo ids
 *
 * Needs UNSPLASH_ACCESS_KEY in .env (free key from unsplash.com/developers). The key is never committed.
 * Following the Unsplash API guidelines, images are hotlinked from images.unsplash.com and every photo is credited.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));
const KEY = process.env.UNSPLASH_ACCESS_KEY;
if (!KEY) {
  console.error('UNSPLASH_ACCESS_KEY is missing. Create a free key at https://unsplash.com/developers and add it to .env');
  process.exit(1);
}

/** Search terms per product, in sets (template name → queries). Product shots (flat lay, hanger) over model shots. */
const SHOES = {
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

const GARMENTS = {
  'Barrel-leg jeans': ['folded jeans'],
  'Washed linen shirt': ['linen shirt hanger'],
  'Heavyweight pocket tee': ['white t-shirt flat lay'],
  'Merino crewneck': ['folded wool sweater'],
  'Fisherman jumper': ['cable knit sweater'],
  'Denim trucker jacket': ['denim jacket hanging'],
  'Wool-blend overcoat': ['wool coat hanger'],
  'Wide-leg linen trousers': ['linen trousers'],
  'Linen midi dress': ['linen dress hanger'],
  'Relaxed chinos': ['chino trousers folded'],
  'Oxford button-down': ['oxford shirt folded'],
  'Canvas tote': ['canvas tote bag'],
  'Leather weekender': ['leather duffel bag'],
  'Wool beanie': ['knit beanie'],
};

/** Products the home page shows (rails and the linen edit), still without photos. */
const HOME = {
  'Fine rib long-sleeve': ['long sleeve top folded'],
  'Cable-knit cardigan': ['knit cardigan hanger'],
  'Ballet flat': ['leather ballet flats'],
  'Lambswool scarf': ['wool scarf folded'],
  'Knit midi dress': ['knit dress hanger'],
  'Roll-top backpack': ['roll top backpack'],
  'Packable rain shell': ['rain jacket hanging'],
  'Jersey t-shirt dress': ['t-shirt dress hanger'],
  'Boxy linen tee': ['linen t-shirt'],
  'Poplin wrap blouse': ['wrap blouse'],
  'Bucket hat': ['bucket hat'],
  'Six-panel cap': ['plain baseball cap'],
  'Linen scarf': ['linen scarf'],
};

/** Round 4: the rest of the catalogue, product shots only (categories without usable results are left out). */
const REST = {
  'Merino crew tee': ['grey t-shirt flat lay'],
  'Striped boat-neck top': ['striped shirt folded'],
  'Garment-dyed tee': ['black t-shirt hanger'],
  'Henley top': ['henley shirt'],
  'Loopback sweatshirt': ['sweatshirt flat lay'],
  'Zip hoodie': ['hoodie hanger'],
  'Canvas overshirt': ['overshirt hanger'],
  'Flannel check shirt': ['flannel shirt folded'],
  'Chore shirt': ['chore coat'],
  'Camp-collar shirt': ['short sleeve shirt hanger'],
  'Denim western shirt': ['denim shirt folded'],
  'Cotton knit polo': ['knit polo shirt'],
  'Mohair-blend vest': ['knit vest'],
  'Half-zip knit': ['half zip sweater'],
  'Cashmere-blend turtleneck': ['turtleneck sweater folded'],
  'Canvas work jacket': ['canvas jacket hanger'],
  'Waxed field jacket': ['waxed jacket'],
  'Quilted liner jacket': ['quilted jacket'],
  'Unstructured linen blazer': ['linen blazer hanger'],
  'Fleece zip jacket': ['fleece jacket'],
  'Carpenter trousers': ['work pants folded'],
  'Pleated wool trousers': ['wool trousers'],
  'Linen drawstring shorts': ['linen shorts'],
  'Straight selvedge jeans': ['selvedge denim'],
  'Poplin shirt dress': ['shirt dress hanger'],
  'Pleated midi skirt': ['pleated skirt hanger'],
  'Tiered cotton skirt': ['cotton skirt hanger'],
  'Leather bucket bag': ['leather bucket bag'],
  'Crossbody pouch': ['small crossbody bag'],
  'Silk-blend bandana': ['bandana'],
  'Ribbed socks, 3-pack': ['socks flat lay'],
  'Leather card holder': ['leather card holder'],
};

/** Round 5: products not searched before. */
const ROUND5 = {
  'Cropped cotton tank': ['tank top flat lay'],
  'Soft-drape blouse': ['silk blouse hanger'],
  'Rib-knit cardigan': ['cardigan folded'],
  'Drawstring cotton trousers': ['cotton pants folded'],
  'Utility cargo trousers': ['cargo pants folded'],
  'Tailored shorts': ['chino shorts'],
  'Tapered rigid jeans': ['raw denim jeans'],
  'High-rise straight jeans': ['jeans flat lay'],
  'Loose carpenter jeans': ['carpenter jeans'],
  'Denim work skirt': ['denim skirt flat lay'],
  'Utility boiler suit': ['jumpsuit hanger'],
  'Nylon belt bag': ['belt bag'],
  'Webbing belt': ['canvas belt'],
  'Hiking socks': ['wool socks'],
  'Organic cotton socks, 5-pack': ['white socks'],
};

export const QUERY_SETS = { shoes: SHOES, garments: GARMENTS, home: HOME, rest: REST, round5: ROUND5 };

const BRANDS = /levi|wrangler|lee jeans|diesel|zara|h&m|uniqlo|patagonia|carhartt|north face|ralph lauren|polo ralph|tommy hilfiger|supreme|champion|lacoste|burberry|nike|adidas|converse|vans|puma|reebok|jordan|asics|new balance|timberland|martens|ugg|fila|skechers|gucci|louis vuitton|chanel|balenciaga|yeezy|crocs|birkenstock|clarks|veja|on running|hoka|salomon|common projects|golden goose/i;

/**
 * GET the Unsplash API. Search results are cached on disk as they arrive, so hitting the hourly limit
 * halfway through a run loses nothing, and a rerun only spends requests on the queries still missing.
 */
async function api(pathname) {
  const cacheable = pathname.startsWith('/search/');
  const cacheFile = path.join(root, '.cache', 'unsplash', 'q', `${Buffer.from(pathname).toString('base64url')}.json`);
  if (cacheable && existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, 'utf8'));
  const res = await fetch(`https://api.unsplash.com${pathname}`, {
    headers: { Authorization: `Client-ID ${KEY}`, 'Accept-Version': 'v1' },
  });
  if (res.status === 403 && (await res.clone().text()).includes('Rate Limit')) {
    console.error(`Hourly limit reached (${res.headers.get('x-ratelimit-limit') ?? 50}/hour). Results so far are cached; run the same command again later.`);
    process.exit(2);
  }
  if (!res.ok) throw new Error(`Unsplash ${pathname} answered ${res.status}: ${await res.text()}`);
  const data = await res.json();
  if (cacheable) {
    mkdirSync(path.dirname(cacheFile), { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(data));
  }
  return data;
}

async function search(set = 'shoes', only) {
  const all = QUERY_SETS[set];
  // Optional: just one product of the set (saves requests on the free plan)
  const QUERIES = only ? Object.fromEntries(Object.entries(all ?? {}).filter(([name]) => name === only)) : all;
  if (!QUERIES) throw new Error(`Unknown set "${set}". Use: ${Object.keys(QUERY_SETS).join(', ')}`);
  const out = path.join(root, '.cache', 'unsplash');
  mkdirSync(out, { recursive: true });
  const candidates = [];
  for (const [product, queries] of Object.entries(QUERIES)) {
    for (const q of queries) {
      const data = await api(`/search/photos?query=${encodeURIComponent(q)}&per_page=20&content_filter=high&order_by=relevant`);
      for (const p of data.results) {
        const text = `${p.description ?? ''} ${p.alt_description ?? ''} ${(p.tags ?? []).map((t) => t.title).join(' ')}`;
        if (p.premium || p.plus || BRANDS.test(text)) continue; // Unsplash+ is not free; no other brands' products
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
  writeFileSync(path.join(out, `candidates-${set}.json`), JSON.stringify(candidates, null, 2));
  const html =
    '<!doctype html><meta charset="utf-8"><style>body{font:12px sans-serif;margin:8px}h2{margin:16px 0 6px}div{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}figure{margin:0}img{width:100%;height:160px;object-fit:contain;background:#f2f3f6}figcaption{height:30px;overflow:hidden}</style>' +
    Object.keys(QUERIES)
      .map((product) => {
        const items = candidates.filter((c) => c.product === product);
        return `<h2>${product}</h2><div>${items.map((c) => `<figure><img src="${c.thumb}"><figcaption><b>${c.id}</b> ${c.photographer}</figcaption></figure>`).join('')}</div>`;
      })
      .join('');
  writeFileSync(path.join(out, `sheet-${set}.html`), html);
  console.log(`${candidates.length} candidates → .cache/unsplash/sheet-${set}.html`);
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
if (command === 'search') await search(args[0], args[1]);
else if (command === 'resolve') await resolve(args);
else console.log('Usage: node scripts/unsplash.mjs search [shoes|garments] | resolve <id…>');
