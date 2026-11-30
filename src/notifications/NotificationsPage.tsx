import {
  Alert,
  Anchor,
  Box,
  Button,
  Group,
  Pagination,
  Paper,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'

import { QueryError } from '../catalog/QueryError'
import { formatLongDate, formatTime, userTimeZone } from '../format/time'
import {
  linkFor,
  useMarkRead,
  useNotifications,
  useUnreadCount,
  type Notification,
} from './queries'
import { PageTitle } from '../layout/PageTitle'

function NotificationItem({
  notification: n,
  timeZone,
  onRead,
}: {
  notification: Notification
  timeZone: string
  onRead: (id: string) => void
}) {
  const to = linkFor(n)
  const markRead = () => !n.read && onRead(n.id!)
  return (
    <Paper
      withBorder
      p="md"
      component="article"
      aria-label={`${n.title}${n.read ? '' : ' (unread)'}`}
      bg={n.read ? undefined : 'var(--mantine-primary-color-0)'}
    >
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
        <Group align="flex-start" wrap="nowrap" gap="sm">
          <Box
            mt={7}
            w={8}
            h={8}
            style={{
              borderRadius: '50%',
              flexShrink: 0,
              background: n.read ? 'transparent' : 'var(--mantine-primary-color-filled)',
            }}
            aria-hidden
          />
          <Stack gap={2}>
            {to ? (
              <Anchor component={Link} to={to} onClick={markRead} fw={n.read ? 500 : 700}>
                {n.title}
              </Anchor>
            ) : (
              <Text fw={n.read ? 500 : 700}>{n.title}</Text>
            )}
            {n.body && <Text size="sm">{n.body}</Text>}
            <Text size="xs" c="dimmed">
              {formatLongDate(n.createdAt, timeZone)}, {formatTime(n.createdAt, timeZone)}
            </Text>
          </Stack>
        </Group>
        {!n.read && (
          <Button variant="subtle" size="compact-sm" onClick={markRead}>
            Mark as read
          </Button>
        )}
      </Group>
    </Paper>
  )
}

/** Notifications, newest first; refreshed every 30 seconds while open. */
export function NotificationsPage() {
  const timeZone = useMemo(() => userTimeZone(), [])
  const [params, setParams] = useSearchParams()
  const unreadOnly = params.get('show') === 'unread'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const notifications = useNotifications(unreadOnly, page)
  const { data: unread = 0 } = useUnreadCount(true)
  const { markRead, markAllRead } = useMarkRead()
  const error = markRead.error ?? markAllRead.error

  return (
    <Stack gap="md" maw={860}>
      <Group justify="space-between">
        <PageTitle title="Notifications" />
        <Title order={2}>Notifications</Title>
        <Button
          variant="default"
          onClick={() => markAllRead.mutate()}
          loading={markAllRead.isPending}
          disabled={unread === 0}
        >
          Mark all as read
        </Button>
      </Group>
      <SegmentedControl
        data={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: unread > 0 ? `Unread (${unread})` : 'Unread' },
        ]}
        value={unreadOnly ? 'unread' : 'all'}
        onChange={(value) => setParams(value === 'unread' ? { show: 'unread' } : {})}
        aria-label="Show"
        w="fit-content"
      />
      {error && (
        <Alert color="red" role="alert">
          {error.message}
        </Alert>
      )}
      {notifications.isError ? (
        <QueryError error={notifications.error} onRetry={() => void notifications.refetch()} />
      ) : notifications.isPending ? (
        <Skeleton height={80} radius="md" aria-label="Loading notifications" />
      ) : (notifications.data.items ?? []).length === 0 ? (
        <Text c="dimmed">
          {unreadOnly
            ? "You're all caught up."
            : 'No notifications yet. Updates about your bookings will appear here.'}
        </Text>
      ) : (
        <>
          <Stack gap="sm">
            {notifications.data.items!.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                timeZone={timeZone}
                onRead={(id) => markRead.mutate(id)}
              />
            ))}
          </Stack>
          {(notifications.data.totalPages ?? 0) > 1 && (
            <nav aria-label="Pages">
              <Pagination
                total={notifications.data.totalPages!}
                value={page}
                onChange={(next) =>
                  setParams({
                    ...(unreadOnly ? { show: 'unread' } : {}),
                    ...(next > 1 ? { page: String(next) } : {}),
                  })
                }
              />
            </nav>
          )}
        </>
      )}
    </Stack>
  )
}
