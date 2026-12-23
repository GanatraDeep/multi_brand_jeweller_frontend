import type { Vendor, VendorInput } from '@jeweller/api';
import { useState } from 'react';
import { Field } from './ui';

export interface VendorDraft {
  name: string;
  gstin: string;
  phone: string;
  address: string;
}
export const emptyVendor: VendorDraft = { name: '', gstin: '', phone: '', address: '' };

export const toVendorDraft = (v: VendorInput | Vendor): VendorDraft => ({
  name: v.name,
  gstin: v.gstin ?? '',
  phone: v.phone ?? '',
  address: v.address ?? '',
});

/** Undefined when no vendor was typed. */
export const toVendorInput = (d: VendorDraft): VendorInput | undefined =>
  d.name.trim()
    ? {
        name: d.name.trim(),
        gstin: d.gstin || undefined,
        phone: d.phone.trim() || undefined,
        address: d.address.trim() || undefined,
      }
    : undefined;

const DETAILS = ['gstin', 'phone', 'address'] as const;

/** Vendor details on a purchase bill. Typing the name of a saved vendor fills in the rest. */
export function VendorFields({
  value,
  onChange,
  vendors,
}: {
  value: VendorDraft;
  onChange: (v: VendorDraft) => void;
  vendors: Vendor[];
}) {
  const [filled, setFilled] = useState<VendorDraft | null>(null);
  const needName = DETAILS.some((k) => value[k].trim());

  const setName = (name: string) => {
    // Details that came from a saved vendor leave with its name, so they never end up on another firm.
    const next = { ...value, name };
    if (filled) for (const k of DETAILS) if (next[k] === filled[k]) next[k] = '';
    const match = vendors.find((v) => v.name.trim().toLowerCase() === name.trim().toLowerCase());
    const saved = match ? toVendorDraft(match) : null;
    if (saved) for (const k of DETAILS) next[k] ||= saved[k];
    setFilled(saved);
    onChange(next);
  };

  return (
    <div className="grid gap-4 rounded-2xl bg-white p-4 ring-1 ring-ink-100 sm:grid-cols-6">
      <Field label="Vendor firm name" className="sm:col-span-4">
        <input
          className="input"
          list="vendor-options"
          placeholder="e.g. Rajkot Kundan Works"
          maxLength={200}
          required={needName}
          value={value.name}
          onChange={(e) => setName(e.target.value)}
        />
        <datalist id="vendor-options">
          {vendors.map((v) => (
            <option key={v.id} value={v.name}>
              {[v.gstin, v.phone].filter(Boolean).join(' · ')}
            </option>
          ))}
        </datalist>
      </Field>
      <Field label="Mobile no." className="sm:col-span-2">
        <input
          className="input"
          type="tel"
          maxLength={30}
          value={value.phone}
          onChange={(e) => onChange({ ...value, phone: e.target.value })}
        />
      </Field>
      <Field label="GST no." className="sm:col-span-2">
        <input
          className="input font-mono uppercase placeholder:font-sans placeholder:normal-case"
          placeholder="15 characters"
          pattern="[0-9]{2}[0-9A-Za-z]{13}"
          title="15 characters, like 24ABCDE1234F1Z5"
          value={value.gstin}
          onChange={(e) => onChange({ ...value, gstin: e.target.value.replace(/\s/g, '').toUpperCase() })}
        />
      </Field>
      <Field label="Address" className="sm:col-span-4">
        <input
          className="input"
          maxLength={500}
          value={value.address}
          onChange={(e) => onChange({ ...value, address: e.target.value })}
        />
      </Field>
    </div>
  );
}
