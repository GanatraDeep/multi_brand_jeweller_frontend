import { ClipboardList } from 'lucide-react';
import { Link } from 'react-router';
import { Card, EmptyState } from './ui';

/** Shown instead of a product form when the owner allows new products only through purchases. */
export function PurchaseOnlyNotice() {
  return (
    <Card>
      <EmptyState
        icon={<ClipboardList className="size-5" />}
        title="New products are added through purchases"
        action={
          <Link to="/purchases" state={{ create: true }} className="btn-gold">
            New purchase
          </Link>
        }
      >
        Adding products directly is turned off. Record the vendor's bill and add the new designs on it.
      </EmptyState>
    </Card>
  );
}
