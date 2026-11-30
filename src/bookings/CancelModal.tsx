import { Alert, Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useState } from 'react'

import { formatMoney } from '../format/format'
import { useBookingActions, type Booking } from './queries'
import { POLICY, isWithinFreeChangeCutoff, lateCancellationSplit } from './status'

/** Confirms a customer cancellation and says exactly what will be refunded. */
export function CancelModal({
  booking,
  timeZone,
  opened,
  onClose,
}: {
  booking: Booking
  timeZone: string
  opened: boolean
  onClose: () => void
}) {
  const { cancel } = useBookingActions(booking.id!, timeZone)
  const [reason, setReason] = useState('')
  const amount = booking.payment?.amount ?? booking.price?.amount ?? 0
  const currency = booking.payment?.currency ?? booking.price?.currency
  const late = isWithinFreeChangeCutoff(booking.start)
  const { fee, refund } = lateCancellationSplit(amount)

  return (
    <Modal opened={opened} onClose={onClose} title="Cancel booking?">
      <Stack>
        {late ? (
          <Alert color="orange" icon={<IconAlertTriangle size={18} />}>
            This booking starts within {POLICY.freeChangeHours} hours, so a {POLICY.lateFeePercent}%
            late fee applies: you'll pay {formatMoney(fee, currency)} and get{' '}
            {formatMoney(refund, currency)} back.
          </Alert>
        ) : (
          <Text size="sm">
            Free cancellation: you'll get the full {formatMoney(amount, currency)} back.
          </Text>
        )}
        <Textarea
          label="Reason (optional)"
          maxLength={500}
          autosize
          minRows={2}
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
        />
        {cancel.isError && (
          <Alert color="red" role="alert">
            {cancel.error.message}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Keep booking
          </Button>
          <Button
            color="red"
            loading={cancel.isPending}
            onClick={() => cancel.mutate(reason.trim() || undefined, { onSuccess: onClose })}
          >
            Cancel booking
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
