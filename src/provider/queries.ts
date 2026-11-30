import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ApiError } from '../api/ApiError'
import { api, call } from '../api/client'
import type { components } from '../api/schema'

export type Onboarding = components['schemas']['OnboardingResponse']
export type OnboardingStatus = NonNullable<Onboarding['status']>
export type Window = components['schemas']['WindowDto']
export type DayOfWeek = Window['dayOfWeek']
export type Availability = components['schemas']['AvailabilityRequest']
export type ServiceArea = components['schemas']['ServiceAreaRequest']

const KEY = ['provider'] as const

export function useOnboarding() {
  return useQuery({
    queryKey: [...KEY, 'onboarding'],
    queryFn: () => call(api.GET('/api/provider/onboarding')),
  })
}

export function useProviderProfile() {
  return useQuery({
    queryKey: [...KEY, 'profile'],
    queryFn: () => call(api.GET('/api/provider/profile')),
  })
}

export function useSkills() {
  return useQuery({
    queryKey: [...KEY, 'skills'],
    queryFn: () => call(api.GET('/api/provider/skills')),
  })
}

/** The service area, or null until one is set. */
export function useServiceArea() {
  return useQuery({
    queryKey: [...KEY, 'area'],
    queryFn: () =>
      call(api.GET('/api/provider/service-area')).catch((e: unknown) => {
        if (e instanceof ApiError && e.code === 'service-area-not-found') return null
        throw e
      }),
  })
}

export function useAvailability() {
  return useQuery({
    queryKey: [...KEY, 'availability'],
    queryFn: () => call(api.GET('/api/provider/availability')),
  })
}

/** Every catalog service (at most 50 fit one page), for the skills picker. */
export function useAllServices() {
  return useQuery({
    queryKey: ['catalog', 'services', 'all'],
    queryFn: () =>
      call(api.GET('/api/catalog/services', { params: { query: { size: 50, sort: 'name' } } })),
    staleTime: 5 * 60_000,
  })
}

/** Saving any part refreshes the onboarding checklist too. */
export function useProviderMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY })
  return {
    saveProfile: useMutation({
      mutationFn: (body: { bio?: string; yearsOfExperience?: number }) =>
        call(api.PUT('/api/provider/profile', { body })),
      onSuccess: refresh,
    }),
    saveSkills: useMutation({
      mutationFn: (serviceSlugs: string[]) =>
        call(api.PUT('/api/provider/skills', { body: { serviceSlugs } })),
      onSuccess: refresh,
    }),
    saveArea: useMutation({
      mutationFn: (body: ServiceArea) => call(api.PUT('/api/provider/service-area', { body })),
      onSuccess: refresh,
    }),
    saveAvailability: useMutation({
      mutationFn: (body: Availability) => call(api.PUT('/api/provider/availability', { body })),
      onSuccess: refresh,
    }),
    submit: useMutation({
      mutationFn: () => call(api.POST('/api/provider/onboarding/submit')),
      onSuccess: refresh,
    }),
  }
}

export type Job = components['schemas']['BookingResponse']

export const JOBS_PAGE_SIZE = 10

/** My jobs as a provider, soonest first. */
export function useJobs(status: Job['status'] | undefined, page: number, timeZone: string) {
  return useQuery({
    queryKey: ['bookings', 'jobs', { status, page, timeZone }],
    queryFn: () =>
      call(
        api.GET('/api/provider/bookings', {
          params: { query: { status, page: page - 1, size: JOBS_PAGE_SIZE, timeZone } },
        }),
      ),
  })
}

/** Start, complete, and cancel a job; each refreshes every booking query afterwards. */
export function useJobActions(id: string, timeZone: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['bookings'] })
  const path = { params: { path: { id }, query: { timeZone } } }
  return {
    start: useMutation({
      mutationFn: () => call(api.POST('/api/provider/bookings/{id}/start', path)),
      onSuccess: refresh,
    }),
    complete: useMutation({
      mutationFn: () => call(api.POST('/api/provider/bookings/{id}/complete', path)),
      onSuccess: refresh,
    }),
    cancel: useMutation({
      mutationFn: (reason: string) =>
        call(api.POST('/api/provider/bookings/{id}/cancel', { ...path, body: { reason } })),
      onSuccess: refresh,
    }),
  }
}

export function useEarnings() {
  return useQuery({
    queryKey: ['bookings', 'earnings'],
    queryFn: () => call(api.GET('/api/provider/earnings')),
  })
}

export function useProviderReviews(providerId: string, page: number) {
  return useQuery({
    queryKey: ['reviews', providerId, page],
    queryFn: () =>
      call(
        api.GET('/api/providers/{id}/reviews', {
          params: { path: { id: providerId }, query: { page: page - 1, size: 10 } },
        }),
      ),
  })
}
