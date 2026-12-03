import { PageHeader } from '../../shared/ui/PageHeader';
import { useGuests } from '../guests/api';

/** Placeholder until the dashboard module is migrated; shows the pattern: read data only through hooks. */
export function DashboardPage() {
  const guests = useGuests();
  return (
    <div>
      <PageHeader title="Dashboard" subtitle="DirectStay v2 — modules move here one by one" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs uppercase text-stone-500 font-semibold">Guest profiles</div>
          <div className="text-2xl font-bold">{guests.isLoading ? '…' : guests.data?.length ?? 0}</div>
        </div>
      </div>
    </div>
  );
}
