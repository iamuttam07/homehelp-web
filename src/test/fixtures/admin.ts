import { http, HttpResponse } from 'msw'

import type { ProviderDetail } from '../../admin/queries'
import { problem } from '../problem'

const API = 'http://localhost:8080'

let providers: ProviderDetail[] = []

/** Controls for the fake admin provider API; reset after every test. */
export const adminApi = {
  reset: () => {
    providers = []
  },
  /** Adds a provider waiting for review, with a complete profile unless overridden. */
  seedProvider: (overrides: Partial<ProviderDetail> = {}): ProviderDetail => {
    const provider: ProviderDetail = {
      userId: `pv${providers.length + 1}`,
      fullName: 'Sam Lee',
      email: 'sam@example.com',
      phone: '+447700900456',
      status: 'PENDING_REVIEW',
      submittedAt: '2026-11-20T10:00:00Z',
      bio: 'Mobile barber.',
      yearsOfExperience: 3,
      checklist: { skills: true, serviceArea: true, availability: true },
      skills: [
        {
          slug: 'mens-haircut',
          name: "Men's haircut",
          categoryName: 'Salon at home',
          basePrice: 25,
          currency: 'GBP',
          durationMinutes: 30,
        },
      ],
      serviceArea: { latitude: 51.51, longitude: -0.09, radiusKm: 10 },
      availability: {
        timeZone: 'Europe/London',
        windows: [
          { dayOfWeek: 'SATURDAY', start: '13:00', end: '16:00' },
          { dayOfWeek: 'SATURDAY', start: '09:00', end: '12:00' },
        ],
      },
      ...overrides,
    }
    providers.push(provider)
    return provider
  },
  find: (id: string) => providers.find((p) => p.userId === id),
}

/** The backend's admin provider rules, enough for the screens' tests. */
export const adminHandlers = [
  http.get(`${API}/api/admin/providers`, ({ request }) => {
    const status = new URL(request.url).searchParams.get('status') ?? 'PENDING_REVIEW'
    const items = providers
      .filter((p) => p.status === status)
      .map((p) => ({
        userId: p.userId,
        fullName: p.fullName,
        email: p.email,
        status: p.status,
        submittedAt: p.submittedAt,
        reviewedAt: p.reviewedAt,
        skillCount: p.skills?.length ?? 0,
      }))
    return HttpResponse.json({
      items,
      page: 0,
      size: 10,
      totalItems: items.length,
      totalPages: 1,
      hasNext: false,
    })
  }),

  http.get(`${API}/api/admin/providers/:id`, ({ params }) => {
    const provider = adminApi.find(params.id as string)
    return provider ? HttpResponse.json(provider) : problem(404, 'provider-not-found')
  }),

  http.post(`${API}/api/admin/providers/:id/approve`, ({ params }) => {
    const provider = adminApi.find(params.id as string)
    if (!provider) return problem(404, 'provider-not-found')
    if (provider.status !== 'PENDING_REVIEW') return problem(409, 'onboarding-conflict')
    Object.assign(provider, { status: 'APPROVED', reviewedAt: '2026-11-23T12:00:00Z' })
    return HttpResponse.json(provider)
  }),

  http.post(`${API}/api/admin/providers/:id/reject`, async ({ params, request }) => {
    const provider = adminApi.find(params.id as string)
    if (!provider) return problem(404, 'provider-not-found')
    const { reason } = (await request.json()) as { reason?: string }
    if (!reason?.trim()) {
      return problem(400, 'validation-failed', {
        errors: [{ field: 'reason', message: 'must not be blank' }],
      })
    }
    if (provider.status !== 'PENDING_REVIEW') return problem(409, 'onboarding-conflict')
    Object.assign(provider, { status: 'REJECTED', rejectionReason: reason })
    return HttpResponse.json(provider)
  }),
]
