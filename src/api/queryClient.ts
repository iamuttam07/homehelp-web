import { QueryClient } from '@tanstack/react-query'

import { ApiError } from './ApiError'

/**
 * TanStack Query settings: retry only when the server may recover (network trouble or
 * 5xx), never on 4xx answers like 404 or 409.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) =>
          failureCount < 2 &&
          error instanceof ApiError &&
          (error.isNetworkError || error.status >= 500),
      },
      mutations: { retry: false },
    },
  })
}
