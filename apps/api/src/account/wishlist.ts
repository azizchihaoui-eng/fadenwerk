import type { ProductCard } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';
import type { CatalogueRepository } from '../catalogue/repository';

export interface WishlistRepository {
  list(userId: number): Promise<ProductCard[]>;
  add(userId: number, slug: string): Promise<ProductCard[]>;
  remove(userId: number, slug: string): Promise<ProductCard[]>;
  /** On login: add the products saved on this device to the account's wishlist. */
  merge(userId: number, slugs: string[]): Promise<ProductCard[]>;
}

export function createWishlistRepository(db: Queryable, catalogue: CatalogueRepository): WishlistRepository {
  const list = async (userId: number) => {
    const { rows } = await db.query<{ slug: string }>(
      `select p.slug from wishlist_items w join products p on p.id = w.product_id
       where w.user_id = $1 and p.published order by w.added_at desc`,
      [userId],
    );
    return catalogue.getCards(rows.map((r) => r.slug));
  };

  const addMany = (userId: number, slugs: string[]) =>
    db.query(
      `insert into wishlist_items (user_id, product_id)
       select $1, id from products where slug = any($2::text[]) and published
       on conflict do nothing`,
      [userId, slugs],
    );

  return {
    list,
    async add(userId, slug) {
      await addMany(userId, [slug]);
      return list(userId);
    },
    async remove(userId, slug) {
      await db.query(
        'delete from wishlist_items where user_id = $1 and product_id = (select id from products where slug = $2)',
        [userId, slug],
      );
      return list(userId);
    },
    async merge(userId, slugs) {
      if (slugs.length > 0) await addMany(userId, slugs.slice(0, 200));
      return list(userId);
    },
  };
}
