export interface Line {
  sku: string;
  quantity: string;
  price: string;
}

export const emptyLine = (): Line => ({ sku: '', quantity: '1', price: '' });

/** Editable rows of SKU, quantity and price for purchase and sale entry. */
export function LineItems({
  lines,
  onChange,
  priceLabel,
  priceRequired,
}: {
  lines: Line[];
  onChange: (lines: Line[]) => void;
  priceLabel: string;
  priceRequired: boolean;
}) {
  const update = (i: number, patch: Partial<Line>) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div>
      <table className="table">
        <thead>
          <tr>
            <th>SKU</th>
            <th>Quantity</th>
            <th>{priceLabel}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <input
                  className="input font-mono uppercase"
                  required
                  value={l.sku}
                  onChange={(e) => update(i, { sku: e.target.value.toUpperCase() })}
                />
              </td>
              <td>
                <input
                  className="input"
                  type="number"
                  min="1"
                  required
                  value={l.quantity}
                  onChange={(e) => update(i, { quantity: e.target.value })}
                />
              </td>
              <td>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  required={priceRequired}
                  value={l.price}
                  onChange={(e) => update(i, { price: e.target.value })}
                />
              </td>
              <td>
                {lines.length > 1 && (
                  <button
                    type="button"
                    className="text-sm text-red-700"
                    onClick={() => onChange(lines.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn-secondary mt-3" onClick={() => onChange([...lines, emptyLine()])}>
        Add line
      </button>
    </div>
  );
}
