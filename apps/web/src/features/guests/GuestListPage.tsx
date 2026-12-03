import { useMemo, useState } from 'react';
import type { Guest } from '@directstay/shared';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Button } from '../../shared/ui/Button';
import { useDeleteGuest, useGuests } from './api';
import { GuestFormDialog } from './GuestFormDialog';

export function GuestListPage() {
  const guests = useGuests();
  const remove = useDeleteGuest();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Guest | 'new' | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = guests.data || [];
    return q ? list.filter((g) => [g.name, g.mobile, g.email, g.idNumber].some((v) => String(v || '').toLowerCase().includes(q))) : list;
  }, [guests.data, query]);

  return (
    <div>
      <PageHeader title="Guest Profiles" subtitle={`${guests.data?.length ?? 0} registered guests`} actions={<Button onClick={() => setEditing('new')}>+ Add guest</Button>} />
      <input className="input mb-4 max-w-sm" placeholder="Search name, mobile, email, ID…" value={query} onChange={(e) => setQuery(e.target.value)} />
      {guests.isLoading && <p className="text-sm text-stone-500">Loading…</p>}
      {guests.error && <p className="text-sm text-rose-600">{(guests.error as Error).message}</p>}
      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs uppercase text-stone-600">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Mobile</th>
              <th className="px-4 py-2">ID</th>
              <th className="px-4 py-2">City</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id} className="border-t">
                <td className="px-4 py-2 font-semibold">{g.name}</td>
                <td className="px-4 py-2 font-mono">{g.mobile}</td>
                <td className="px-4 py-2">{g.idNumber ? `${g.idType === 'Other' ? g.idTypeLabel || 'ID' : g.idType} · ${g.idNumber}` : '—'}</td>
                <td className="px-4 py-2">{g.city || '—'}</td>
                <td className="px-4 py-2 text-right space-x-2 whitespace-nowrap">
                  <Button variant="secondary" onClick={() => setEditing(g)}>
                    Edit
                  </Button>
                  <Button variant="danger" disabled={remove.isPending} onClick={() => confirm(`Delete ${g.name}?`) && remove.mutate(g.id)}>
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
            {!guests.isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                  No guests found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {editing && <GuestFormDialog guest={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
