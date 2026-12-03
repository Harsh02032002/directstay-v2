import { QueryClient } from '@tanstack/react-query';

/** Single cache for all server data. Screens never copy server data into their own state. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 },
  },
});
