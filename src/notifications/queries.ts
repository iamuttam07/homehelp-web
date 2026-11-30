import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, call } from '../api/client'
import type { components } from '../api/schema'

export type Notification = components['schemas']['NotificationResponse']

/** How often to ask the API for new notifications while the app is open and visible. */
export const POLL_MS = 30_000

export const NOTIFICATIONS_PAGE_SIZE = 20

const KEY = ['notifications'] as const

/**
 * The unread count for the bell, polled every 30 seconds. TanStack Query pauses polling
 * while the tab is hidden and checks again when it's shown.
 */
export function useUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'unread-count'],
    queryFn: async () => (await call(api.GET('/api/notifications/unread-count'))).count ?? 0,
    enabled,
    refetchInterval: POLL_MS,
    staleTime: 0,
  })
}

export function useNotifications(unreadOnly: boolean, page: number) {
  return useQuery({
    queryKey: [...KEY, 'list', { unreadOnly, page }],
    queryFn: () =>
      call(
        api.GET('/api/notifications', {
          params: { query: { unreadOnly, page: page - 1, size: NOTIFICATIONS_PAGE_SIZE } },
        }),
      ),
    refetchInterval: POLL_MS,
    staleTime: 0,
  })
}

export function useMarkRead() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY })
  return {
    markRead: useMutation({
      mutationFn: (id: string) =>
        call(api.POST('/api/notifications/{id}/read', { params: { path: { id } } })),
      onSuccess: refresh,
    }),
    markAllRead: useMutation({
      mutationFn: () => call(api.POST('/api/notifications/read-all')),
      onSuccess: refresh,
    }),
  }
}

/** Where a notification leads: its booking, or the provider page it's about. */
export function linkFor(n: Notification): string | null {
  if (n.type === 'PROVIDER_APPROVED' || n.type === 'PROVIDER_REJECTED')
    return '/provider/onboarding'
  if (n.type === 'REVIEW_RECEIVED') return '/provider/reviews'
  return n.bookingId ? `/bookings/${n.bookingId}` : null
}
