import { useMutation, useQuery } from '@tanstack/react-query';
import type { Guest, GuestInput, WriteResult } from '@directstay/shared';
import { api } from '../../data/apiClient';
import { queryClient } from '../../data/queryClient';

/** Query key = collection name, so a live-sync "guests changed" event refreshes this automatically. */
const KEY = ['guests'] as const;

export function useGuests() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await api<{ ok: true; data: Guest[] }>('/api/v2/guests')).data,
  });
}

export function useSaveGuest() {
  return useMutation({
    mutationFn: (input: GuestInput) =>
      input.id
        ? api<WriteResult<Guest>>(`/api/v2/guests/${encodeURIComponent(input.id)}`, { method: 'PATCH', body: input })
        : api<WriteResult<Guest>>('/api/v2/guests', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteGuest() {
  return useMutation({
    mutationFn: (id: string) => api<WriteResult<{ id: string }>>(`/api/v2/guests/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
