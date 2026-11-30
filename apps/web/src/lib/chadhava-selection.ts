/**
 * The chosen chadhava items travel from the offering page to checkout in the
 * URL, as `items=<itemId>.<quantity>,<itemId>.<quantity>`. Ids are cuids, so
 * neither separator can appear in one. Keeping it in the URL means a login
 * redirect in between does not lose the selection.
 */
export type Selection = Record<string, number>;

export function encodeSelection(selection: Selection): string {
  return Object.entries(selection)
    .filter(([, quantity]) => quantity > 0)
    .map(([id, quantity]) => `${id}.${quantity}`)
    .join(',');
}

export function decodeSelection(value: string | null | undefined): Selection {
  const selection: Selection = {};
  for (const part of (value ?? '').split(',')) {
    const [id, raw] = part.split('.');
    const quantity = Number(raw);
    if (id && /^[a-z0-9]+$/i.test(id) && Number.isInteger(quantity) && quantity > 0) {
      selection[id] = quantity;
    }
  }
  return selection;
}
