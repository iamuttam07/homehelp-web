import { Button, Paper, Stack, Text } from '@mantine/core'
import { useState } from 'react'

import type { Booking } from '../bookings/queries'
import { ReasonModal } from '../common/ReasonModal'
import { useAdminCancel } from './queries'

/** An admin can cancel any booking that hasn't finished, even one in progress. */
export function AdminBookingActions({ booking, timeZone }: { booking: Booking; timeZone: string }) {
  const cancel = useAdminCancel(booking.id!, timeZone)
  const [cancelling, setCancelling] = useState(false)

  if (booking.status !== 'CONFIRMED' && booking.status !== 'IN_PROGRESS') return null

  return (
    <Paper withBorder p="lg">
      <Stack gap="xs" align="flex-start">
        <Button color="red" variant="light" onClick={() => setCancelling(true)}>
          Cancel booking
        </Button>
        <Text size="sm" c="dimmed">
          The customer gets a full refund. Both the customer and the provider are told.
        </Text>
      </Stack>
      <ReasonModal
        opened={cancelling}
        onClose={() => setCancelling(false)}
        title="Cancel this booking?"
        explanation="The customer gets a full refund. Your reason is shown to the customer and the provider."
        keepLabel="Keep booking"
        confirmLabel="Cancel booking"
        onConfirm={(reason) => cancel.mutate(reason, { onSuccess: () => setCancelling(false) })}
        pending={cancel.isPending}
        error={cancel.error?.message}
      />
    </Paper>
  )
}
