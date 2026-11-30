import { ActionIcon, Indicator } from '@mantine/core'
import { IconBell } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'

import { useUnreadCount } from './queries'

/** Data that a new notification may mean has changed (a booking cancelled, a profile approved). */
const REFRESH_ON_NEW = [['bookings'], ['provider'], ['admin'], ['notifications', 'list']]

/**
 * The header bell with the unread count. When the count goes up, pages showing bookings or
 * onboarding are refreshed too, so what the notification describes is already on screen.
 */
export function NotificationBell() {
  const queryClient = useQueryClient()
  const { data: count = 0 } = useUnreadCount(true)
  const previous = useRef<number | null>(null)

  useEffect(() => {
    if (previous.current !== null && count > previous.current) {
      for (const queryKey of REFRESH_ON_NEW) void queryClient.invalidateQueries({ queryKey })
    }
    previous.current = count
  }, [count, queryClient])

  return (
    <Indicator
      label={count > 9 ? '9+' : count}
      disabled={count === 0}
      size={16}
      offset={6}
      color="red"
    >
      <ActionIcon
        component={Link}
        to="/notifications"
        variant="subtle"
        size="lg"
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
      >
        <IconBell size={20} />
      </ActionIcon>
    </Indicator>
  )
}
