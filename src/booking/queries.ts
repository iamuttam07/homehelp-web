import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, call } from '../api/client'
import type { components } from '../api/schema'

export type Slot = components['schemas']['Slot']
export type Hold = components['schemas']['HoldResponse']
export type Booking = components['schemas']['BookingResponse']

/** Free start times for a service at an address on a date. */
export function useSlots(params: {
  service: string
  date: string | null
  addressId: string | null
  timeZone: string
}) {
  return useQuery({
    queryKey: ['booking', 'slots', params],
    queryFn: () =>
      call(
        api.GET('/api/slots', {
          params: {
            query: {
              service: params.service,
              date: params.date!,
              addressId: params.addressId!,
              timeZone: params.timeZone,
            },
          },
        }),
      ),
    enabled: !!params.date && !!params.addressId,
    // Times go quickly; always ask again when the page comes back into view.
    staleTime: 0,
  })
}

export function useHoldSlot() {
  return useMutation({
    mutationFn: (body: { service: string; addressId: string; start: string; timeZone: string }) =>
      call(api.POST('/api/slot-holds', { body })),
  })
}

/** Lets the time go (best effort: an abandoned hold expires on its own anyway). */
export function releaseHold(holdId: string): Promise<void> {
  return call(api.DELETE('/api/slot-holds/{id}', { params: { path: { id: holdId } } }))
    .then(() => undefined)
    .catch(() => undefined)
}

export function useCreateBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (args: { holdId: string; notes?: string; timeZone: string }) =>
      call(
        api.POST('/api/bookings', {
          params: { query: { timeZone: args.timeZone } },
          body: { holdId: args.holdId, notes: args.notes },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
  })
}
