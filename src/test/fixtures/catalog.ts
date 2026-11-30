import { http, HttpResponse } from 'msw'

import type { Category, Service } from '../../catalog/queries'
import { problem } from '../problem'

const API = 'http://localhost:8080'

export const categories: Category[] = [
  {
    id: 'c1',
    slug: 'cleaning',
    name: 'Cleaning',
    icon: 'sparkles',
    serviceCount: 2,
    description: 'Cleaning.',
  },
  {
    id: 'c2',
    slug: 'plumbing',
    name: 'Plumbing',
    icon: 'wrench',
    serviceCount: 2,
    description: 'Plumbing.',
  },
  {
    id: 'c3',
    slug: 'salon-at-home',
    name: 'Salon at home',
    icon: 'scissors',
    serviceCount: 1,
    description: 'Salon.',
  },
]

function service(
  slug: string,
  name: string,
  category: Category,
  basePrice: number,
  durationMinutes: number,
  description: string,
): Service {
  return {
    id: `s-${slug}`,
    slug,
    name,
    description,
    category: { slug: category.slug, name: category.name },
    basePrice,
    currency: 'GBP',
    durationMinutes,
  }
}

export const services: Service[] = [
  service(
    'standard-home-clean',
    'Standard home clean',
    categories[0],
    60,
    120,
    'Dusting, vacuuming, mopping.',
  ),
  service('deep-clean', 'Deep clean', categories[0], 150, 240, 'Top-to-bottom clean.'),
  service('leak-repair', 'Leak repair', categories[1], 75, 60, 'Find and fix a leak under a sink.'),
  service('boiler-service', 'Boiler service', categories[1], 90, 60, 'Annual gas boiler service.'),
  service('mens-haircut', "Men's haircut", categories[2], 25, 30, 'Cut and style.'),
]

const SORTERS: Record<string, (a: Service, b: Service) => number> = {
  name: (a, b) => a.name!.localeCompare(b.name!),
  price_asc: (a, b) => a.basePrice! - b.basePrice! || a.name!.localeCompare(b.name!),
  price_desc: (a, b) => b.basePrice! - a.basePrice! || a.name!.localeCompare(b.name!),
  duration: (a, b) => a.durationMinutes! - b.durationMinutes! || a.name!.localeCompare(b.name!),
}

/** Behaves like the real catalog API: filters, sorting, and pages. */
export const catalogHandlers = [
  http.get(`${API}/api/catalog/categories`, () => HttpResponse.json(categories)),

  http.get(`${API}/api/catalog/services`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const num = (key: string) => (query.has(key) ? Number(query.get(key)) : undefined)
    const [min, max, maxDuration] = [num('minPrice'), num('maxPrice'), num('maxDuration')]
    if (min !== undefined && max !== undefined && min > max) {
      return problem(400, 'invalid-price-range')
    }
    const q = query.get('q')?.toLowerCase()
    const matches = services
      .filter((s) => !query.get('category') || s.category?.slug === query.get('category'))
      .filter((s) => !q || `${s.name} ${s.description}`.toLowerCase().includes(q))
      .filter((s) => min === undefined || s.basePrice! >= min)
      .filter((s) => max === undefined || s.basePrice! <= max)
      .filter((s) => maxDuration === undefined || s.durationMinutes! <= maxDuration)
      .sort(SORTERS[query.get('sort') ?? 'name'])
    const page = num('page') ?? 0
    const size = num('size') ?? 20
    return HttpResponse.json({
      items: matches.slice(page * size, page * size + size),
      page,
      size,
      totalItems: matches.length,
      totalPages: Math.ceil(matches.length / size),
      hasNext: (page + 1) * size < matches.length,
    })
  }),

  http.get(`${API}/api/catalog/services/:slug`, ({ params }) => {
    const found = services.find((s) => s.slug === params.slug)
    return found ? HttpResponse.json(found) : problem(404, 'service-not-found')
  }),
]
