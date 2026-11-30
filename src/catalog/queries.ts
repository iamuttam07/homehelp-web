import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { api, call } from '../api/client'
import type { components } from '../api/schema'

export type Category = components['schemas']['CategoryResponse']
export type Service = components['schemas']['ServiceResponse']

export const SORTS = {
  name: 'Name',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  duration: 'Shortest first',
} as const

export type Sort = keyof typeof SORTS

export const PAGE_SIZE = 12

/** The catalog filters, as kept in the page address. */
export interface ServiceFilters {
  category?: string
  q?: string
  minPrice?: number
  maxPrice?: number
  maxDuration?: number
  sort: Sort
  page: number
}

export function useCategories() {
  return useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: () => call(api.GET('/api/catalog/categories')),
    staleTime: 5 * 60_000,
  })
}

export function useServices(filters: ServiceFilters, enabled = true) {
  return useQuery({
    queryKey: ['catalog', 'services', filters],
    queryFn: () =>
      call(
        api.GET('/api/catalog/services', {
          params: {
            query: {
              category: filters.category,
              q: filters.q,
              minPrice: filters.minPrice,
              maxPrice: filters.maxPrice,
              maxDuration: filters.maxDuration,
              sort: filters.sort,
              page: filters.page - 1,
              size: PAGE_SIZE,
            },
          },
        }),
      ),
    // Keep showing the previous results while the next page or filter loads.
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useService(slug: string) {
  return useQuery({
    queryKey: ['catalog', 'service', slug],
    queryFn: () => call(api.GET('/api/catalog/services/{slug}', { params: { path: { slug } } })),
  })
}
