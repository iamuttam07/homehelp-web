import { Alert, Button, Chip, Group, Modal, Skeleton, Stack, Text } from '@mantine/core'
import { useMemo, useState } from 'react'

import { ApiError } from '../api/ApiError'
import { DayChooser } from '../booking/DayChooser'
import { QueryError } from '../catalog/QueryError'
import { formatDay, formatTime, nextDays } from '../format/time'
import { useBookingActions, useRescheduleSlots, type Booking } from './queries'

/** Pick a new date and time for a booking, from the times it could move to. */
export function RescheduleModal({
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
  const days = useMemo(() => nextDays(14, timeZone), [timeZone])
  const [date, setDate] = useState<string | null>(null)
  const [start, setStart] = useState<string | null>(null)
  const slots = useRescheduleSlots(booking.id!, opened ? date : null, timeZone)
  const { reschedule } = useBookingActions(booking.id!, timeZone)

  const close = () => {
    setDate(null)
    setStart(null)
    reschedule.reset()
    onClose()
  }

  const errorText =
    reschedule.error instanceof ApiError && reschedule.error.code === 'slot-unavailable'
      ? 'That time was just taken. Please pick another.'
      : reschedule.error?.message
  const slotList = slots.data?.slots ?? []

  return (
    <Modal opened={opened} onClose={close} title="Reschedule booking" size="lg">
      <Stack>
        <Text size="sm" c="dimmed">
          Currently {formatDay(booking.start!.slice(0, 10))}, {formatTime(booking.start, timeZone)}.
          Pick a new day and time.
        </Text>
        <DayChooser
          days={days}
          value={date}
          onChange={(day) => {
            setDate(day)
            setStart(null)
            reschedule.reset()
          }}
        />
        {date &&
          (slots.isError ? (
            <QueryError error={slots.error} onRetry={() => void slots.refetch()} />
          ) : slots.isPending ? (
            <Skeleton height={40} radius="md" />
          ) : slotList.length === 0 ? (
            <Text c="dimmed">No free times on this day. Please try another date.</Text>
          ) : (
            <Chip.Group multiple={false} value={start} onChange={setStart}>
              <Group gap="xs" role="group" aria-label="New time">
                {slotList.map((slot) => {
                  const current = slot.start === booking.start
                  return (
                    <Chip key={slot.start} value={slot.start!} disabled={current}>
                      {formatTime(slot.start, timeZone)}
                      {current ? ' (current)' : ''}
                    </Chip>
                  )
                })}
              </Group>
            </Chip.Group>
          ))}
        {errorText && (
          <Alert color="red" role="alert">
            {errorText}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            Keep current time
          </Button>
          <Button
            disabled={!start}
            loading={reschedule.isPending}
            onClick={() =>
              start &&
              reschedule.mutate(start, {
                onSuccess: close,
                onError: () => void slots.refetch(),
              })
            }
          >
            {start ? `Move to ${formatTime(start, timeZone)}` : 'Choose a time'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
