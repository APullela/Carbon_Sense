/** Prints receipts for the stand. */
export function receipts(orders, shop) {
  const out = [];
  for (const order of orders) {
    const names = Object.keys(shop.prices).sort();
    const place = names.indexOf(order.size) + 1;
    out.push(`${shop.name} #${order.id}: ${order.cups} x ${order.size} (item ${place})`);
  }
  return out;
}

/** Three signs, always the same three. */
export async function checkSigns(ask) {
  const seen = [];
  for (const sign of ['open', 'closed', 'back-soon']) {
    seen.push(await ask(sign));
  }
  return seen;
}
