import {
  Alert,
  Anchor,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Timeline,
  Title,
} from '@mantine/core'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'

import { AdminBookingActions } from '../admin/AdminBookingActions'
import { ApiError } from '../api/ApiError'
import { QueryError } from '../catalog/QueryError'
import { formatMoney } from '../format/format'
import { formatLongDate, formatTime, userTimeZone } from '../format/time'
import { NotFoundPage } from '../pages/NotFoundPage'
import { JobActions } from '../provider/JobActions'
import { useSession } from '../session/useSession'
import { CancelModal } from './CancelModal'
import { useBooking, type Booking } from './queries'
import { RescheduleModal } from './RescheduleModal'
import { ReviewSection } from './ReviewSection'
import { StatusBadge } from './StatusBadge'
import { POLICY, isWithinFreeChangeCutoff } from './status'
import { PageTitle } from '../layout/PageTitle'

const EVENT_LABELS = {
  CREATED: 'Booked',
  RESCHEDULED: 'Rescheduled',
  STARTED: 'Job started',
  COMPLETED: 'Job completed',
  CANCELLED: 'Cancelled',
} as const

const ROLE_WORDS = {
  CUSTOMER: 'customer',
  PROVIDER: 'provider',
  ADMIN: 'HomeHelp support',
} as const

const PAYMENT_LABELS = {
  PAID: 'Paid',
  PARTIALLY_REFUNDED: 'Partly refunded',
  REFUNDED: 'Refunded',
} as const

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack gap={0}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      {/* Long values such as the payment reference wrap instead of widening the page. */}
      <Text style={{ overflowWrap: 'anywhere' }}>{children}</Text>
    </Stack>
  )
}

/** What the customer may still do, and why not if they can't. */
function customerActions(booking: Booking) {
  const confirmed = booking.status === 'CONFIRMED'
  const started = !!booking.start && Date.parse(booking.start) <= Date.now()
  const withinCutoff = isWithinFreeChangeCutoff(booking.start)
  const reschedules = booking.rescheduleCount ?? 0
  return {
    canCancel: confirmed && !started,
    canReschedule: confirmed && !withinCutoff && reschedules < POLICY.maxReschedules,
    rescheduleNote: !confirmed
      ? null
      : withinCutoff
        ? `Rescheduling closes ${POLICY.freeChangeHours} hours before the start.`
        : reschedules >= POLICY.maxReschedules
          ? `This booking has already been rescheduled ${POLICY.maxReschedules} times.`
          : null,
  }
}

export function BookingDetailPage() {
  const { id = '' } = useParams()
  const { user } = useSession()
  const timeZone = useMemo(() => userTimeZone(), [])
  const booking = useBooking(id, timeZone)
  const [cancelling, setCancelling] = useState(false)
  const [rescheduling, setRescheduling] = useState(false)

  if (booking.isPending) return <Skeleton height={320} radius="md" aria-label="Loading booking" />
  if (booking.isError) {
    if (booking.error instanceof ApiError && booking.error.status === 404) return <NotFoundPage />
    return <QueryError error={booking.error} onRetry={() => void booking.refetch()} />
  }

  const b = booking.data
  const isCustomer = user?.id === b.customer?.id
  const isProvider = user?.id === b.provider?.id
  const isAdmin = user?.role === 'ADMIN'
  const actions = customerActions(b)
  const address = [b.address?.line1, b.address?.line2, b.address?.city, b.address?.postcode]
    .filter(Boolean)
    .join(', ')

  return (
    <Stack gap="md" maw={860}>
      {isCustomer && (
        <Anchor component={Link} to="/bookings" size="sm">
          ← My bookings
        </Anchor>
      )}
      {isProvider && (
        <Anchor component={Link} to="/provider/jobs" size="sm">
          ← Jobs
        </Anchor>
      )}
      {isAdmin && (
        <Anchor component={Link} to="/admin/bookings" size="sm">
          ← Bookings
        </Anchor>
      )}
      <Group gap="sm">
        <PageTitle title={b.service?.name} />
        <Title order={2}>{b.service?.name}</Title>
        <StatusBadge status={b.status} />
      </Group>

      <Paper withBorder p="lg">
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <Field label="When">
            {formatLongDate(b.start, timeZone)}, {formatTime(b.start, timeZone)}–
            {formatTime(b.end, timeZone)}
          </Field>
          <Field label="Where">{address}</Field>
          {(isCustomer || isAdmin) && <Field label="Provider">{b.provider?.fullName ?? '—'}</Field>}
          {!isCustomer && (
            <Field label="Customer">
              {b.customer?.fullName}
              {b.customer?.phone ? ` · ${b.customer.phone}` : ''}
            </Field>
          )}
          <Field label="Price">{formatMoney(b.price?.amount, b.price?.currency)}</Field>
          {b.notes && <Field label="Notes">{b.notes}</Field>}
          {(b.rescheduleCount ?? 0) > 0 && (
            <Field label="Times rescheduled">
              {b.rescheduleCount} of {POLICY.maxReschedules} times
            </Field>
          )}
        </SimpleGrid>
      </Paper>

      {b.cancellation && (
        <Alert color="gray" title="Cancelled">
          By the {ROLE_WORDS[b.cancellation.byRole ?? 'CUSTOMER']}
          {b.cancellation.at ? ` on ${formatLongDate(b.cancellation.at, timeZone)}` : ''}.
          {b.cancellation.reason ? ` Reason: ${b.cancellation.reason}.` : ''}
          {b.cancellation.late
            ? ` Late cancellation: a ${POLICY.lateFeePercent}% fee applied.`
            : ''}
        </Alert>
      )}

      {b.payment && (
        <Paper withBorder p="lg">
          <Stack gap="xs">
            <Title order={4}>Payment</Title>
            <SimpleGrid cols={{ base: 2, sm: 4 }}>
              <Field label="Status">{PAYMENT_LABELS[b.payment.status ?? 'PAID']}</Field>
              <Field label="Amount paid">{formatMoney(b.payment.amount, b.payment.currency)}</Field>
              <Field label="Refunded amount">
                {formatMoney(b.payment.refundedAmount ?? 0, b.payment.currency)}
              </Field>
              <Field label="Reference">{b.payment.reference}</Field>
            </SimpleGrid>
          </Stack>
        </Paper>
      )}

      {isCustomer && b.status === 'CONFIRMED' && (
        <Paper withBorder p="lg">
          <Stack gap="xs">
            <Group>
              <Button onClick={() => setRescheduling(true)} disabled={!actions.canReschedule}>
                Reschedule
              </Button>
              <Button
                color="red"
                variant="light"
                onClick={() => setCancelling(true)}
                disabled={!actions.canCancel}
              >
                Cancel booking
              </Button>
            </Group>
            {actions.rescheduleNote && (
              <Text size="sm" c="dimmed">
                {actions.rescheduleNote}
              </Text>
            )}
          </Stack>
        </Paper>
      )}

      {isProvider && <JobActions booking={b} timeZone={timeZone} />}
      {isAdmin && <AdminBookingActions booking={b} timeZone={timeZone} />}

      {b.status === 'COMPLETED' && (
        <ReviewSection booking={b} timeZone={timeZone} canWrite={isCustomer} />
      )}

      {b.history && b.history.length > 0 && (
        <Paper withBorder p="lg">
          <Stack gap="sm">
            <Title order={4}>History</Title>
            <Timeline bulletSize={14} lineWidth={2} active={b.history.length - 1}>
              {b.history.map((event, i) => (
                <Timeline.Item key={i} title={EVENT_LABELS[event.type ?? 'CREATED']}>
                  <Text size="xs" c="dimmed">
                    {formatLongDate(event.at, timeZone)}, {formatTime(event.at, timeZone)} · by the{' '}
                    {ROLE_WORDS[event.byRole ?? 'CUSTOMER']}
                  </Text>
                  {event.details && <Text size="sm">{event.details}</Text>}
                </Timeline.Item>
              ))}
            </Timeline>
          </Stack>
        </Paper>
      )}

      {isCustomer && b.status === 'CONFIRMED' && (
        <>
          <CancelModal
            booking={b}
            timeZone={timeZone}
            opened={cancelling}
            onClose={() => setCancelling(false)}
          />
          <RescheduleModal
            booking={b}
            timeZone={timeZone}
            opened={rescheduling}
            onClose={() => setRescheduling(false)}
          />
        </>
      )}
    </Stack>
  )
}
