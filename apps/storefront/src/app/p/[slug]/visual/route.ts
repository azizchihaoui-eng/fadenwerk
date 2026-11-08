import { getProduct } from '@/lib/api';
import { illustrationSvg } from '@/lib/illustrations';

/**
 * The product illustration as a standalone SVG image, so structured data and social previews
 * have an image URL until real product photos are added.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug);
  if (!product) return new Response('Not found', { status: 404 });
  const svg = illustrationSvg(product.category.slug, product.colours[0]?.hex ?? '#b7a98f', product.name);
  return new Response(svg, {
    headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=86400' },
  });
}
