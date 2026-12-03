import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import type { ApiPage, Guest, GuestInput, WriteResult } from '@directstay/shared';
import { api, newIdempotencyKey } from '../../data/apiClient';
import { queryClient } from '../../data/queryClient';

/** Query key starts with the collection name, so a live-sync "guests changed" event refreshes every page. */
const KEY = ['guests'] as const;

export type GuestSummary = Omit<Guest, 'idProofFileData' | 'idProofBackFileData'> & { hasIdProof?: boolean };
export interface GuestListParams {
  page?: number;
  limit?: 10 | 25 | 50 | 100;
  q?: string;
  sort?: 'name' | 'createdAt' | 'updatedAt';
  order?: 'asc' | 'desc';
}

/** One page of guests. The previous page stays on screen while the next one loads (no flashing table). */
export function useGuests(params: GuestListParams = {}) {
  return useQuery({
    queryKey: [...KEY, 'list', params],
    queryFn: ({ signal }) => api<ApiPage<GuestSummary>>('/api/v2/guests', { query: { ...params }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useGuest(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async ({ signal }) => (await api<{ success: true; data: Guest }>(`/api/v2/guests/${encodeURIComponent(id!)}`, { signal })).data,
  });
}

export function useSaveGuest() {
  return useMutation({
    mutationFn: (input: GuestInput) =>
      input.id
        ? api<WriteResult<Guest>>(`/api/v2/guests/${encodeURIComponent(input.id)}`, { method: 'PATCH', body: input })
        : api<WriteResult<Guest>>('/api/v2/guests', { method: 'POST', body: input, idempotencyKey: newIdempotencyKey() }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteGuest() {
  return useMutation({
    mutationFn: (id: string) => api<WriteResult<{ id: string }>>(`/api/v2/guests/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
