import { PAGE_SIZE, SORTS, type ServiceFilters, type Sort } from './queries'

export { PAGE_SIZE }

function number(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

/** Reads the filters from the address, ignoring anything invalid. */
export function readFilters(params: URLSearchParams): ServiceFilters {
  const sort = params.get('sort')
  const page = number(params.get('page'))
  return {
    category: params.get('category') || undefined,
    q: params.get('q')?.trim() || undefined,
    minPrice: number(params.get('minPrice')),
    maxPrice: number(params.get('maxPrice')),
    maxDuration: number(params.get('maxDuration')),
    sort: sort && sort in SORTS ? (sort as Sort) : 'name',
    page: page && page >= 1 ? Math.floor(page) : 1,
  }
}

/** Writes filters to the address, leaving out defaults so links stay short. */
export function writeFilters(filters: ServiceFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.category) params.set('category', filters.category)
  if (filters.q) params.set('q', filters.q)
  if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice))
  if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice))
  if (filters.maxDuration !== undefined) params.set('maxDuration', String(filters.maxDuration))
  if (filters.sort !== 'name') params.set('sort', filters.sort)
  if (filters.page > 1) params.set('page', String(filters.page))
  return params
}
