import { type DeliveryAddress, INDIAN_STATES } from '@jeweller/api';
import { Field } from '../ui';

export const emptyAddress = (): DeliveryAddress => ({
  name: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
});

/** Drops empty optional fields before saving. */
export function cleanAddress(a: DeliveryAddress): DeliveryAddress {
  const opt = (v?: string) => v?.trim() || undefined;
  return {
    name: opt(a.name),
    phone: opt(a.phone),
    line1: a.line1.trim(),
    line2: opt(a.line2),
    landmark: opt(a.landmark),
    city: a.city.trim(),
    state: a.state,
    pincode: a.pincode.trim(),
  };
}

/** The address as lines, for reading. */
export const addressLines = (a: DeliveryAddress) =>
  [a.line1, a.line2, a.landmark, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean) as string[];

/** Delivery address fields. `person` adds the receiver's name and phone. */
export function AddressForm({
  value,
  onChange,
  person,
}: {
  value: DeliveryAddress;
  onChange: (a: DeliveryAddress) => void;
  person?: boolean;
}) {
  const set = (patch: Partial<DeliveryAddress>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {person && (
        <>
          <Field label="Receiver">
            <input
              className="input"
              required
              maxLength={80}
              value={value.name ?? ''}
              onChange={(e) => set({ name: e.target.value })}
            />
          </Field>
          <Field label="Phone">
            <input
              className="input"
              inputMode="tel"
              required
              maxLength={20}
              value={value.phone ?? ''}
              onChange={(e) => set({ phone: e.target.value })}
            />
          </Field>
        </>
      )}
      <Field label="House, building, street" className="sm:col-span-2">
        <input
          className="input"
          required
          minLength={3}
          maxLength={200}
          value={value.line1}
          onChange={(e) => set({ line1: e.target.value })}
        />
      </Field>
      <Field label="Area (optional)">
        <input
          className="input"
          maxLength={200}
          value={value.line2 ?? ''}
          onChange={(e) => set({ line2: e.target.value })}
        />
      </Field>
      <Field label="Landmark (optional)">
        <input
          className="input"
          maxLength={120}
          value={value.landmark ?? ''}
          onChange={(e) => set({ landmark: e.target.value })}
        />
      </Field>
      <Field label="City">
        <input
          className="input"
          required
          minLength={2}
          maxLength={80}
          value={value.city}
          onChange={(e) => set({ city: e.target.value })}
        />
      </Field>
      <Field label="PIN code">
        <input
          className="input"
          required
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          title="6 digits"
          value={value.pincode}
          onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '') })}
        />
      </Field>
      <Field label="State" className="sm:col-span-2">
        <select className="input" required value={value.state} onChange={(e) => set({ state: e.target.value })}>
          <option value="">Choose a state</option>
          {INDIAN_STATES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}
