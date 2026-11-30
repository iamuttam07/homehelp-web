import {
  Card,
  Group,
  Pagination,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'

import type { Booking, BookingStatus } from '../bookings/queries'
import { StatusBadge } from '../bookings/StatusBadge'
import { STATUS_LABELS } from '../bookings/status'
import { QueryError } from '../catalog/QueryError'
import { formatMoney } from '../format/format'
import { formatLongDate, formatTime, userTimeZone } from '../format/time'
import { useAdminBookings } from './queries'
import { PageTitle } from '../layout/PageTitle'

const STATUSES: BookingStatus[] = ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']
const FILTERS = [
  { value: '', label: 'All' },
  ...STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
]

function BookingRow({ booking, timeZone }: { booking: Booking; timeZone: string }) {
  return (
    <Card
      withBorder
      padding="md"
      component={Link}
      to={`/bookings/${booking.id}`}
      aria-label={`${booking.service?.name} for ${booking.customer?.fullName}`}
    >
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Stack gap={2}>
          <Group gap="xs">
            <Text fw={600}>{booking.service?.name}</Text>
            <StatusBadge status={booking.status} />
          </Group>
          <Text size="sm">
            {formatLongDate(booking.start, timeZone)}, {formatTime(booking.start, timeZone)}–
            {formatTime(booking.end, timeZone)}
          </Text>
          <Text size="sm" c="dimmed">
            {booking.customer?.fullName} with {booking.provider?.fullName ?? 'no provider'} ·{' '}
            {booking.address?.postcode}
          </Text>
        </Stack>
        <Text fw={600}>{formatMoney(booking.price?.amount, booking.price?.currency)}</Text>
      </Group>
    </Card>
  )
}

/** Every booking, soonest first, filtered by status; each opens the booking page. */
export function AdminBookingsPage() {
  const timeZone = useMemo(() => userTimeZone(), [])
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status') as BookingStatus | null
  const status = statusParam && STATUSES.includes(statusParam) ? statusParam : undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const bookings = useAdminBookings(status, page, timeZone)

  return (
    <Stack gap="md" maw={860}>
      <PageTitle title="Bookings" />
      <Title order={2}>Bookings</Title>
      <SegmentedControl
        data={FILTERS}
        value={status ?? ''}
        onChange={(value) => setParams(value ? { status: value } : {})}
        aria-label="Status"
        w="fit-content"
      />
      {bookings.isError ? (
        <QueryError error={bookings.error} onRetry={() => void bookings.refetch()} />
      ) : bookings.isPending ? (
        <Skeleton height={90} radius="md" aria-label="Loading bookings" />
      ) : (bookings.data.items ?? []).length === 0 ? (
        <Text c="dimmed">{status ? 'No bookings with this status.' : 'No bookings yet.'}</Text>
      ) : (
        <>
          <Text size="sm" c="dimmed">
            {bookings.data.totalItems} {bookings.data.totalItems === 1 ? 'booking' : 'bookings'}
          </Text>
          <Stack gap="sm">
            {bookings.data.items!.map((booking) => (
              <BookingRow key={booking.id} booking={booking} timeZone={timeZone} />
            ))}
          </Stack>
          {(bookings.data.totalPages ?? 0) > 1 && (
            <nav aria-label="Pages">
              <Pagination
                total={bookings.data.totalPages!}
                value={page}
                onChange={(next) =>
                  setParams({
                    ...(status ? { status } : {}),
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
