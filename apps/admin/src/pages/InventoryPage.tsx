import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { LOW_STOCK_ALERT, restockSchema, type InventoryCell, type InventoryResponse, type InventoryRow } from '@fadenwerk/shared';
import { Button, Card, cx, EmptyState, ErrorState, PageHeader, Pagination, SkeletonRows } from '@/components/ui';
import { api, post, qs } from '@/lib/api';
import { number } from '@/lib/format';
import { useCan } from '@/lib/staff';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';

const CATEGORIES = [
  { value: '', label: 'All categories' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'shoes', label: 'Shoes' },
  { value: 'accessories', label: 'Accessories' },
];

function level(cell: InventoryCell) {
  if (cell.available <= 0) return 'out';
  if (cell.available <= LOW_STOCK_ALERT) return 'low';
  return 'ok';
}

/** Small dialog to book incoming stock for one SKU. */
function RestockDialog({ target, onClose }: { target: { row: InventoryRow; colour: string; cell: InventoryCell } | null; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const client = useQueryClient();
  const [quantity, setQuantity] = useState('10');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (target && !dialog.open) {
      setQuantity('10');
      setNote('');
      setError(null);
      dialog.showModal();
    }
    if (!target && dialog.open) dialog.close();
  }, [target]);

  const restock = useMutation({
    mutationFn: (input: { quantity: number; note?: string }) => post<InventoryCell>(`/admin/inventory/${target!.cell.sku}/restock`, input),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['inventory'] });
      client.invalidateQueries({ queryKey: ['overview'] });
      onClose();
    },
    onError: (e) => setError(e.message),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = restockSchema.safeParse({ quantity: Number(quantity), note: note || undefined });
    if (!parsed.success) {
      setError(parsed.error.issues[0]!.message);
      return;
    }
    restock.mutate(parsed.data);
  };

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="restock-title" onClose={onClose}>
      {target ? (
        <form onSubmit={submit} className={styles.dialogBody}>
          <h2 id="restock-title">Book incoming stock</h2>
          <p className={ui.muted}>
            {target.row.name} · {target.colour} · {target.cell.size} · <span className="mono">{target.cell.sku}</span>
          </p>
          <p className="tabular">
            On hand {target.cell.onHand} · reserved {target.cell.reserved} · <b>available {target.cell.available}</b>
          </p>
          <label className={ui.field}>
            <span>Units received</span>
            <input className={ui.input} type="number" min={1} max={500} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={!!error} aria-describedby={error ? 'restock-error' : undefined} autoFocus />
          </label>
          <label className={ui.field}>
            <span>Note (optional)</span>
            <input className={ui.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Delivery note 4711" />
          </label>
          {error ? (
            <p id="restock-error" className={ui.fieldError} role="alert">
              {error}
            </p>
          ) : null}
          <div className={styles.confirmActions}>
            <Button type="submit" variant="primary" disabled={restock.isPending}>
              {restock.isPending ? 'Saving…' : 'Add to stock'}
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}

export function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const can = useCan();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [target, setTarget] = useState<{ row: InventoryRow; colour: string; cell: InventoryCell } | null>(null);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('q') ?? '') !== search.trim()) update({ q: search.trim() || null });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const queryString = qs({ q: params.get('q'), category: params.get('category'), low: params.get('low'), page: params.get('page') });
  const query = useQuery({
    queryKey: ['inventory', queryString],
    queryFn: () => api<InventoryResponse>(`/admin/inventory${queryString}`),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const canRestock = can('inventory.restock');

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Available = on hand − reserved for orders that haven't shipped."
        actions={
          data ? (
            <span className={styles.stockSummary}>
              <span className={cx('care-label', styles.low)}>{number(data.lowSkus)} low</span>
              <span className={cx('care-label', styles.out)}>{number(data.soldOutSkus)} sold out</span>
            </span>
          ) : null
        }
      />
      <Card>
        <div className={styles.filters}>
          <label className={ui.field}>
            <span className="visually-hidden">Search products or SKUs</span>
            <input className={ui.input} type="search" placeholder="Product or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className={ui.field}>
            <span className="visually-hidden">Category</span>
            <select className={ui.select} value={params.get('category') ?? ''} onChange={(e) => update({ category: e.target.value || null })}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.checkbox}>
            <input type="checkbox" checked={params.get('low') === 'true'} onChange={(e) => update({ low: e.target.checked ? 'true' : null })} />
            Low or sold out only
          </label>
        </div>
        <p className={cx(ui.muted, styles.legendRow)}>
          <span className={styles.legendItem}>
            <span className={cx(styles.cellKey, styles.cell_ok)} /> In stock
          </span>
          <span className={styles.legendItem}>
            <span className={cx(styles.cellKey, styles.cell_low)} /> {LOW_STOCK_ALERT} or fewer
          </span>
          <span className={styles.legendItem}>
            <span className={cx(styles.cellKey, styles.cell_out)} /> Sold out
          </span>
          {canRestock ? <span>Select a size to book incoming stock.</span> : null}
        </p>

        {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
        {!data && query.isPending ? <SkeletonRows rows={5} height={120} /> : null}
        {data && data.items.length === 0 ? <EmptyState title="No products match">Try another search or category.</EmptyState> : null}

        <div className={cx(styles.inventory, query.isFetching && styles.refreshing)} aria-busy={query.isFetching}>
          {data?.items.map((row) => (
            <section key={row.productId} className={styles.product} aria-labelledby={`p-${row.productId}`}>
              <header>
                <h2 id={`p-${row.productId}`}>{row.name}</h2>
                <span className={ui.muted}>
                  {row.department === 'unisex' ? 'Unisex' : row.department === 'men' ? 'Men' : 'Women'} · {row.category} · {row.line}
                </span>
                <span className={cx(ui.muted, 'tabular', styles.productTotal)}>{number(row.totalAvailable)} available</span>
              </header>
              {/* Scrolls sideways on phones; without restock buttons inside, the wrapper itself takes keyboard focus */}
              <div className={styles.matrixWrap} tabIndex={canRestock ? undefined : 0} role={canRestock ? undefined : 'region'} aria-label={canRestock ? undefined : `Stock of ${row.name}`}>
                <table className={styles.matrix}>
                  <caption className="visually-hidden">Stock of {row.name} by colour and size</caption>
                  <thead>
                    <tr>
                      <th scope="col">Colour</th>
                      {row.sizes.map((s) => (
                        <th key={s} scope="col">
                          {s.replace('EU ', '')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {row.colours.map((c) => (
                      <tr key={c.slug}>
                        <th scope="row">
                          <span className={styles.swatch} style={{ background: c.hex }} aria-hidden="true" />
                          {c.name}
                        </th>
                        {c.cells.map((cell, i) =>
                          cell ? (
                            <td key={cell.sku}>
                              {canRestock ? (
                                <button
                                  type="button"
                                  className={cx(styles.cell, styles.cellButton, styles[`cell_${level(cell)}`])}
                                  onClick={() => setTarget({ row, colour: c.name, cell })}
                                  aria-label={`${c.name}, ${cell.size}: ${cell.available} available, ${cell.onHand} on hand, ${cell.reserved} reserved. Book stock`}
                                >
                                  {cell.available}
                                </button>
                              ) : (
                                <span className={cx(styles.cell, styles[`cell_${level(cell)}`])} title={`${cell.onHand} on hand, ${cell.reserved} reserved`}>
                                  {cell.available}
                                </span>
                              )}
                            </td>
                          ) : (
                            <td key={i} className={ui.muted}>
                              –
                            </td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
        {data ? <Pagination page={data.page} pageCount={data.pageCount} total={data.total} label="products" onPage={(p) => update({ page: String(p) })} /> : null}
      </Card>
      <RestockDialog target={target} onClose={() => setTarget(null)} />
    </>
  );
}
