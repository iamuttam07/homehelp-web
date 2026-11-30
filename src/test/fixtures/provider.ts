import { http, HttpResponse } from 'msw'

import type { Availability, OnboardingStatus, ServiceArea } from '../../provider/queries'
import { weekProblems } from '../../provider/week'
import { problem } from '../problem'
import { services } from './catalog'

const API = 'http://localhost:8080'

interface State {
  status: OnboardingStatus
  rejectionReason?: string
  submittedAt?: string
  bio?: string
  yearsOfExperience?: number
  skills: string[]
  area: ServiceArea | null
  availability: Availability
  saved: { profile: unknown[]; skills: unknown[]; area: unknown[]; availability: unknown[] }
}

function fresh(): State {
  return {
    status: 'ONBOARDING',
    skills: [],
    area: null,
    availability: { timeZone: 'Europe/London', windows: [] },
    saved: { profile: [], skills: [], area: [], availability: [] },
  }
}

let state = fresh()

/** Controls for the fake provider API; reset after every test. */
export const providerApi = {
  reset: () => {
    state = fresh()
  },
  set: (changes: Partial<State>) => Object.assign(state, changes),
  get saved() {
    return state.saved
  },
}

function checklist() {
  return {
    skills: state.skills.length > 0,
    serviceArea: state.area !== null,
    availability: state.availability.windows.length > 0,
  }
}

function onboarding() {
  const list = checklist()
  const complete = list.skills && list.serviceArea && list.availability
  return {
    status: state.status,
    checklist: list,
    canSubmit: complete && (state.status === 'ONBOARDING' || state.status === 'REJECTED'),
    submittedAt: state.submittedAt,
    rejectionReason: state.status === 'REJECTED' ? state.rejectionReason : undefined,
  }
}

function skillResponses() {
  return state.skills.map((slug) => {
    const s = services.find((x) => x.slug === slug)!
    return {
      slug,
      name: s.name,
      categorySlug: s.category?.slug,
      categoryName: s.category?.name,
      basePrice: s.basePrice,
    }
  })
}

/** The backend's onboarding rules, enough for the screens' tests. */
export const providerHandlers = [
  http.get(`${API}/api/provider/onboarding`, () => HttpResponse.json(onboarding())),

  http.post(`${API}/api/provider/onboarding/submit`, () => {
    if (state.status !== 'ONBOARDING' && state.status !== 'REJECTED') {
      return problem(409, 'onboarding-conflict', { currentStatus: state.status })
    }
    const list = checklist()
    const missing = Object.entries(list)
      .filter(([, done]) => !done)
      .map(([k]) => k)
    if (missing.length > 0) return problem(409, 'profile-incomplete', { missing })
    Object.assign(state, {
      status: 'PENDING_REVIEW',
      submittedAt: new Date().toISOString(),
      rejectionReason: undefined,
    })
    return HttpResponse.json(onboarding())
  }),

  http.get(`${API}/api/provider/profile`, () =>
    HttpResponse.json({ userId: 'p1', bio: state.bio, yearsOfExperience: state.yearsOfExperience }),
  ),
  http.put(`${API}/api/provider/profile`, async ({ request }) => {
    const body = (await request.json()) as { bio?: string; yearsOfExperience?: number }
    state.saved.profile.push(body)
    Object.assign(state, body)
    return HttpResponse.json({ userId: 'p1', ...body })
  }),

  http.get(`${API}/api/provider/skills`, () => HttpResponse.json(skillResponses())),
  http.put(`${API}/api/provider/skills`, async ({ request }) => {
    const { serviceSlugs } = (await request.json()) as { serviceSlugs: string[] }
    state.saved.skills.push(serviceSlugs)
    const unknown = serviceSlugs.filter((slug) => !services.some((s) => s.slug === slug))
    if (unknown.length > 0) return problem(400, 'unknown-services', { unknownSlugs: unknown })
    state.skills = serviceSlugs
    return HttpResponse.json(skillResponses())
  }),

  http.get(`${API}/api/provider/service-area`, () =>
    state.area ? HttpResponse.json(state.area) : problem(404, 'service-area-not-found'),
  ),
  http.put(`${API}/api/provider/service-area`, async ({ request }) => {
    state.area = (await request.json()) as ServiceArea
    state.saved.area.push(state.area)
    return HttpResponse.json(state.area)
  }),

  http.get(`${API}/api/provider/availability`, () => HttpResponse.json(state.availability)),
  http.put(`${API}/api/provider/availability`, async ({ request }) => {
    const body = (await request.json()) as Availability
    state.saved.availability.push(body)
    const problems = weekProblems(body.windows)
    if (problems.length > 0) return problem(400, 'invalid-availability', { problems })
    state.availability = body
    return HttpResponse.json(body)
  }),
]
