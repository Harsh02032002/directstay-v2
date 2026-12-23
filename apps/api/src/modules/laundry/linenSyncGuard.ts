// /api/db/sync sends whole lists from the browser, sometimes from a screen opened hours ago. Linen counts by
// location, linen laundry batches and their stock movements are kept by the server (POST /api/laundry/linen/*),
// so a sync may not overwrite or delete them. A new stock in / stock out typed on the inventory screens still
// counts: it lands in (or comes out of) Clean Stock of the linen item, once per movement id.

import { applyLinenStockInOut, isLinenBatch, isLinenTracked } from '@directstay/shared/laundry/linenStock';

type AnyRec = Record<string, any>;

const idOf = (x: AnyRec | null | undefined) => (x && x.id != null ? String(x.id) : '');

function byId(arr: unknown): Map<string, AnyRec> {
  const m = new Map<string, AnyRec>();
  if (Array.isArray(arr)) for (const x of arr) if (idOf(x)) m.set(idOf(x), x);
  return m;
}

/** Keeps server-owned rows as the server has them; rows only the server may create are dropped if new. */
function keepServerRows(incoming: AnyRec[], prev: AnyRec[], owned: (x: AnyRec) => boolean): AnyRec[] {
  const prevOwned = prev.filter((x) => x && owned(x));
  if (!prevOwned.length && !incoming.some((x) => x && owned(x))) return incoming;
  const prevById = byId(prevOwned);
  const seen = new Set<string>();
  const out: AnyRec[] = [];
  for (const x of incoming) {
    const id = idOf(x);
    const server = id ? prevById.get(id) : undefined;
    if (server) {
      out.push(server);
      seen.add(id);
    } else if (!(x && owned(x))) {
      out.push(x);
    }
  }
  for (const x of prevOwned) if (!seen.has(idOf(x))) out.push(x);
  return out;
}

export function protectServerLinenOnSync(data: AnyRec, prevData: AnyRec, changedKeys: Set<string>): { stockMoves: number; rejected: string[] } {
  const rejected: string[] = [];
  let stockMoves = 0;
  const prevProducts = byId(prevData.inventoryProducts);
  const anyTracked = [...prevProducts.values()].some(isLinenTracked);

  if (Array.isArray(data.laundryOrders)) {
    data.laundryOrders = keepServerRows(data.laundryOrders, Array.isArray(prevData.laundryOrders) ? prevData.laundryOrders : [], isLinenBatch);
  }
  if (Array.isArray(data.inventoryStockMovements)) {
    data.inventoryStockMovements = keepServerRows(
      data.inventoryStockMovements,
      Array.isArray(prevData.inventoryStockMovements) ? prevData.inventoryStockMovements : [],
      (m) => m.serverManaged === true
    );
  }

  if (Array.isArray(data.inventoryProducts)) {
    data.inventoryProducts = data.inventoryProducts.map((p: AnyRec) => {
      if (!p) return p;
      const server = prevProducts.get(idOf(p));
      if (server && isLinenTracked(server)) {
        return { ...p, linenTracked: true, linenStock: server.linenStock, currentStock: server.currentStock, status: server.status };
      }
      if (p.linenTracked || p.linenStock) {
        // Linen tracking is turned on only by the server (Laundry → Linen Items).
        const { linenStock: _drop, ...rest } = p;
        return { ...rest, linenTracked: false };
      }
      return p;
    });
  }

  if (!anyTracked) return { stockMoves, rejected };

  // New stock in / stock out entries for linen items, typed on the inventory screens.
  const prevMoves = byId(prevData.inventoryStockMovements);
  const newMoves: AnyRec[] = Array.isArray(data.inventoryStockMovements)
    ? data.inventoryStockMovements.filter((m: AnyRec) => m && idOf(m) && !prevMoves.has(idOf(m)) && m.serverManaged !== true)
    : [];
  const linenMoves = newMoves.filter((m) => {
    const prod = prevProducts.get(String(m.productId || ''));
    return prod && isLinenTracked(prod) && (m.type === 'IN' || m.type === 'OUT');
  });
  if (!linenMoves.length) return { stockMoves, rejected };

  const products: AnyRec[] = Array.isArray(data.inventoryProducts)
    ? data.inventoryProducts
    : Array.isArray(prevData.inventoryProducts)
      ? [...prevData.inventoryProducts]
      : [];
  const index = new Map<string, number>();
  products.forEach((p, i) => idOf(p) && index.set(idOf(p), i));
  const dropIds = new Set<string>();
  for (const m of linenMoves) {
    const i = index.get(String(m.productId));
    if (i === undefined) continue;
    const before = products[i];
    const qty = Math.floor(Number(m.quantity ?? m.qty) || 0);
    const next = applyLinenStockInOut(before, m.type, qty);
    if (!next) {
      rejected.push(`${before.name || 'Linen'}: stock out of ${qty} is more than the clean stock.`);
      dropIds.add(idOf(m));
      continue;
    }
    if (next !== before) {
      products[i] = { ...next, _version: (Number(before._version) || 0) + 1, updatedAt: new Date().toISOString() };
      stockMoves += 1;
    }
  }
  if (dropIds.size && Array.isArray(data.inventoryStockMovements)) {
    data.inventoryStockMovements = data.inventoryStockMovements.filter((m: AnyRec) => !dropIds.has(idOf(m)));
  }
  if (stockMoves) {
    data.inventoryProducts = products;
    changedKeys.add('inventoryProducts');
  }
  return { stockMoves, rejected };
}
