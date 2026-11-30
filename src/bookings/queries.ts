import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ApiError } from '../api/ApiError'
import { api, call } from '../api/client'
import type { components } from '../api/schema'

export type Booking = components['schemas']['BookingResponse']
export type BookingStatus = NonNullable<Booking['status']>
export type Review = components['schemas']['ReviewResponse']

export const BOOKINGS_PAGE_SIZE = 10

/** My bookings as a customer, soonest first. */
export function useMyBookings(status: BookingStatus | undefined, page: number, timeZone: string) {
  return useQuery({
    queryKey: ['bookings', 'mine', { status, page, timeZone }],
    queryFn: () =>
      call(
        api.GET('/api/bookings', {
          params: { query: { status, page: page - 1, size: BOOKINGS_PAGE_SIZE, timeZone } },
        }),
      ),
    placeholderData: keepPreviousData,
  })
}

export function useBooking(id: string, timeZone: string) {
  return useQuery({
    queryKey: ['bookings', 'detail', id, timeZone],
    queryFn: () =>
      call(api.GET('/api/bookings/{id}', { params: { path: { id }, query: { timeZone } } })),
  })
}

/** Free times a booking could move to on a date. */
export function useRescheduleSlots(id: string, date: string | null, timeZone: string) {
  return useQuery({
    queryKey: ['bookings', 'slots', id, date, timeZone],
    queryFn: () =>
      call(
        api.GET('/api/bookings/{id}/slots', {
          params: { path: { id }, query: { date: date!, timeZone } },
        }),
      ),
    enabled: !!date,
    staleTime: 0,
  })
}

/** The booking's review, or null if there isn't one yet. */
export function useReview(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['bookings', 'review', id],
    queryFn: () =>
      call(api.GET('/api/bookings/{id}/review', { params: { path: { id } } })).catch(
        (e: unknown) => {
          if (e instanceof ApiError && e.code === 'review-not-found') return null
          throw e
        },
      ),
    enabled,
  })
}

/** Cancel, reschedule, and review; each refreshes every booking query afterwards. */
export function useBookingActions(id: string, timeZone: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['bookings'] })
  return {
    cancel: useMutation({
      mutationFn: (reason: string | undefined) =>
        call(
          api.POST('/api/bookings/{id}/cancel', {
            params: { path: { id }, query: { timeZone } },
            body: { reason },
          }),
        ),
      onSuccess: refresh,
    }),
    reschedule: useMutation({
      mutationFn: (start: string) =>
        call(
          api.POST('/api/bookings/{id}/reschedule', {
            params: { path: { id }, query: { timeZone } },
            body: { start },
          }),
        ),
      onSuccess: refresh,
    }),
    review: useMutation({
      mutationFn: (body: { rating: number; comment?: string }) =>
        call(api.POST('/api/bookings/{id}/review', { params: { path: { id } }, body })),
      onSuccess: refresh,
    }),
  }
}
