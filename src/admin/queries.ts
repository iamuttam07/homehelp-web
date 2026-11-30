import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, call } from '../api/client'
import type { components } from '../api/schema'
import type { BookingStatus } from '../bookings/queries'
import type { OnboardingStatus } from '../provider/queries'

export type ProviderSummary = components['schemas']['ProviderSummary']
export type ProviderDetail = components['schemas']['ProviderDetail']

export const ADMIN_PAGE_SIZE = 10

/** Providers with one onboarding status; the review queue is oldest submission first. */
export function useAdminProviders(status: OnboardingStatus, page: number) {
  return useQuery({
    queryKey: ['admin', 'providers', { status, page }],
    queryFn: () =>
      call(
        api.GET('/api/admin/providers', {
          params: { query: { status, page: page - 1, size: ADMIN_PAGE_SIZE } },
        }),
      ),
  })
}

export function useAdminProvider(id: string) {
  return useQuery({
    queryKey: ['admin', 'providers', id],
    queryFn: () => call(api.GET('/api/admin/providers/{id}', { params: { path: { id } } })),
  })
}

/** Approve or reject a provider waiting for review; both refresh the queue. */
export function useProviderDecision(id: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] })
  const path = { params: { path: { id } } }
  return {
    approve: useMutation({
      mutationFn: () => call(api.POST('/api/admin/providers/{id}/approve', path)),
      onSuccess: refresh,
    }),
    reject: useMutation({
      mutationFn: (reason: string) =>
        call(api.POST('/api/admin/providers/{id}/reject', { ...path, body: { reason } })),
      onSuccess: refresh,
    }),
  }
}

/** Every booking, soonest first. */
export function useAdminBookings(
  status: BookingStatus | undefined,
  page: number,
  timeZone: string,
) {
  return useQuery({
    queryKey: ['bookings', 'admin', { status, page, timeZone }],
    queryFn: () =>
      call(
        api.GET('/api/admin/bookings', {
          params: { query: { status, page: page - 1, size: ADMIN_PAGE_SIZE, timeZone } },
        }),
      ),
  })
}

/** Cancel any booking that hasn't finished; refreshes every booking query. */
export function useAdminCancel(id: string, timeZone: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reason: string) =>
      call(
        api.POST('/api/admin/bookings/{id}/cancel', {
          params: { path: { id }, query: { timeZone } },
          body: { reason },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
  })
}
