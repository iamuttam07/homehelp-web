import { Alert, Button, Group, Paper, Stack, Text } from '@mantine/core'
import { useState } from 'react'

import { useNow } from '../booking/useCountdown'
import { ReasonModal } from '../common/ReasonModal'
import type { Booking } from '../bookings/queries'
import { formatTime } from '../format/time'
import { useJobActions } from './queries'

/** The backend lets a provider start a job from this long before its start time. */
const START_EARLY_MINUTES = 30

/** Start, complete, or cancel a job, as its provider. */
export function JobActions({ booking, timeZone }: { booking: Booking; timeZone: string }) {
  const { start, complete, cancel } = useJobActions(booking.id!, timeZone)
  const [cancelling, setCancelling] = useState(false)

  const startsAt = Date.parse(booking.start!)
  const canStartFrom = startsAt - START_EARLY_MINUTES * 60_000
  const now = useNow()
  const confirmed = booking.status === 'CONFIRMED'
  const canStart = confirmed && now >= canStartFrom
  const canCancel = confirmed && now < startsAt
  const error = start.error ?? complete.error

  if (booking.status !== 'CONFIRMED' && booking.status !== 'IN_PROGRESS') return null

  return (
    <Paper withBorder p="lg">
      <Stack gap="xs">
        <Group>
          {confirmed && (
            <Button onClick={() => start.mutate()} loading={start.isPending} disabled={!canStart}>
              Start job
            </Button>
          )}
          {booking.status === 'IN_PROGRESS' && (
            <Button onClick={() => complete.mutate()} loading={complete.isPending}>
              Mark as completed
            </Button>
          )}
          {confirmed && (
            <Button
              color="red"
              variant="light"
              onClick={() => setCancelling(true)}
              disabled={!canCancel}
            >
              Cancel job
            </Button>
          )}
        </Group>
        {confirmed && !canStart && (
          <Text size="sm" c="dimmed">
            You can start this job from {formatTime(new Date(canStartFrom).toISOString(), timeZone)}
            , 30 minutes before it begins.
          </Text>
        )}
        {error && (
          <Alert color="red" role="alert">
            {error.message}
          </Alert>
        )}
      </Stack>

      <ReasonModal
        opened={cancelling}
        onClose={() => setCancelling(false)}
        title="Cancel this job?"
        explanation="The customer gets a full refund and is told your reason."
        keepLabel="Keep job"
        confirmLabel="Cancel job"
        onConfirm={(reason) => cancel.mutate(reason, { onSuccess: () => setCancelling(false) })}
        pending={cancel.isPending}
        error={cancel.error?.message}
      />
    </Paper>
  )
}
