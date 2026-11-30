import {
  Button,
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

import { QueryError } from '../catalog/QueryError'
import { formatMoney } from '../format/format'
import { formatLongDate, formatTime, userTimeZone } from '../format/time'
import { useMyBookings, type Booking, type BookingStatus } from './queries'
import { StatusBadge } from './StatusBadge'
import { STATUS_LABELS } from './status'
import { PageTitle } from '../layout/PageTitle'

const FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All' },
  ...(['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const).map((s) => ({
    value: s,
    label: STATUS_LABELS[s],
  })),
]

function BookingRow({ booking, timeZone }: { booking: Booking; timeZone: string }) {
  return (
    <Card
      withBorder
      padding="md"
      component={Link}
      to={`/bookings/${booking.id}`}
      aria-label={booking.service?.name}
    >
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Stack gap={2}>
          <Group gap="xs">
            <Text fw={600}>{booking.service?.name}</Text>
            <StatusBadge status={booking.status} />
          </Group>
          <Text size="sm">
            {formatLongDate(booking.start, timeZone)}, {formatTime(booking.start, timeZone)}
          </Text>
          <Text size="sm" c="dimmed">
            {booking.address?.line1}, {booking.address?.postcode}
            {booking.provider?.fullName ? ` · ${booking.provider.fullName}` : ''}
          </Text>
        </Stack>
        <Text fw={600}>{formatMoney(booking.price?.amount, booking.price?.currency)}</Text>
      </Group>
    </Card>
  )
}

export function MyBookingsPage() {
  const timeZone = useMemo(() => userTimeZone(), [])
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status = FILTERS.some((f) => f.value === statusParam && f.value)
    ? (statusParam as BookingStatus)
    : undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const bookings = useMyBookings(status, page, timeZone)

  const setFilter = (value: string) => setParams(value ? { status: value } : {})

  return (
    <Stack gap="md" maw={860}>
      <Group justify="space-between">
        <PageTitle title="My bookings" />
        <Title order={2}>My bookings</Title>
        <Button component={Link} to="/services" variant="light">
          Book a service
        </Button>
      </Group>
      <SegmentedControl
        data={FILTERS}
        value={status ?? ''}
        onChange={setFilter}
        aria-label="Status"
        w="fit-content"
      />
      {bookings.isError ? (
        <QueryError error={bookings.error} onRetry={() => void bookings.refetch()} />
      ) : bookings.isPending ? (
        <Stack aria-label="Loading bookings">
          <Skeleton height={90} radius="md" />
          <Skeleton height={90} radius="md" />
        </Stack>
      ) : (bookings.data.items ?? []).length === 0 ? (
        <Stack align="flex-start" gap="xs">
          <Text c="dimmed">
            {status ? 'No bookings with this status.' : 'You have no bookings yet.'}
          </Text>
          {!status && (
            <Button component={Link} to="/services">
              Browse services
            </Button>
          )}
        </Stack>
      ) : (
        <>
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
