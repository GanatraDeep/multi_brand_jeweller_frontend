import type { DeliveryAddress, SaleDetail, SaleUpdateInput } from '@jeweller/api';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { ErrorText, Field, Spinner } from '../ui';
import { AddressForm, cleanAddress, emptyAddress } from './AddressForm';

export interface ShipmentValues {
  id: string;
  companyId: string;
  address: DeliveryAddress | null;
  courier: string | null;
  trackingNumber: string | null;
  packageCount: number;
  packageWeight: number | null;
}

const COURIERS = ['Delhivery', 'Blue Dart', 'DTDC', 'India Post', 'Ekart', 'XpressBees', 'Shadowfax', 'Trackon'];

/** Where an order goes and how: address, courier, tracking number, parcels and weight. */
export function ShipmentForm({
  order,
  onSaved,
  onCancel,
}: {
  order: ShipmentValues;
  onSaved: (s: SaleDetail) => void;
  onCancel: () => void;
}) {
  const [address, setAddress] = useState(order.address ?? emptyAddress());
  const [courier, setCourier] = useState(order.courier ?? '');
  const [tracking, setTracking] = useState(order.trackingNumber ?? '');
  const [parcels, setParcels] = useState(String(order.packageCount));
  const [weight, setWeight] = useState(order.packageWeight ? String(order.packageWeight) : '');
  const save = useMutation({
    mutationFn: () => {
      const body: SaleUpdateInput = {
        shippingAddress: cleanAddress(address),
        courier: courier.trim() || null,
        trackingNumber: tracking.trim() || null,
        packageCount: Number(parcels) || 1,
        packageWeight: Number(weight) || null,
      };
      return api.sales.update(order.id, order.companyId, body);
    },
    onSuccess: (s) => {
      toast.success(`Delivery details saved on ${s.number}`);
      onSaved(s);
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <AddressForm value={address} onChange={setAddress} person />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Courier">
          <input
            className="input"
            list="couriers"
            maxLength={60}
            value={courier}
            onChange={(e) => setCourier(e.target.value)}
          />
          <datalist id="couriers">
            {COURIERS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Tracking no.">
          <input
            className="input font-mono"
            maxLength={60}
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
          />
        </Field>
        <Field label="Parcels">
          <input
            className="input"
            type="number"
            min="1"
            max="200"
            value={parcels}
            onChange={(e) => setParcels(e.target.value)}
          />
        </Field>
        <Field label="Weight (kg)">
          <input
            className="input"
            type="number"
            min="0"
            step="0.001"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </Field>
      </div>
      <ErrorText error={save.error} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={save.isPending}>
          {save.isPending ? <Spinner /> : 'Save delivery details'}
        </button>
      </div>
    </form>
  );
}
