import {
  Alert,
  Anchor,
  Badge,
  Button,
  Chip,
  Group,
  Paper,
  Skeleton,
  Stack,
  Text,
  Textarea,
  Title,
} from '@mantine/core'
import { IconAlertCircle, IconClock } from '@tabler/icons-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'

import { useAddresses } from '../account/queries'
import { ApiError } from '../api/ApiError'
import { useService } from '../catalog/queries'
import { QueryError } from '../catalog/QueryError'
import { formatDuration, formatMoney } from '../format/format'
import { formatTime, nextDays, userTimeZone } from '../format/time'
import { NotFoundPage } from '../pages/NotFoundPage'
import { AddressChooser } from './AddressChooser'
import { BookingConfirmation } from './BookingConfirmation'
import { DayChooser } from './DayChooser'
import {
  releaseHold,
  useCreateBooking,
  useHoldSlot,
  useSlots,
  type Booking,
  type Hold,
} from './queries'
import { formatCountdown, useCountdown } from './useCountdown'
import { PageTitle } from '../layout/PageTitle'

const DAYS_SHOWN = 14

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <Paper withBorder p="lg">
      <Stack gap="sm">
        <Title order={4}>
          {n}. {title}
        </Title>
        {children}
      </Stack>
    </Paper>
  )
}

/**
 * Book a service: address → date → time (held for 10 minutes) → confirm.
 * Leaving or changing the address or date lets the held time go.
 */
export function BookingPage() {
  const { slug = '' } = useParams()
  const timeZone = useMemo(() => userTimeZone(), [])
  const days = useMemo(() => nextDays(DAYS_SHOWN, timeZone), [timeZone])
  const service = useService(slug)
  const addresses = useAddresses()

  const [chosenAddress, setChosenAddress] = useState<string | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [hold, setHold] = useState<Hold | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [booking, setBooking] = useState<Booking | null>(null)

  // Default address unless the customer picked another one.
  const defaultAddress = addresses.data?.find((a) => a.isDefault)?.id ?? null
  const addressId = chosenAddress ?? defaultAddress

  const slots = useSlots({ service: slug, date, addressId, timeZone })
  const holdSlot = useHoldSlot()
  const createBooking = useCreateBooking()
  const secondsLeft = useCountdown(hold?.expiresAt)
  const expired = hold !== null && secondsLeft === 0

  // Let the held time go if the customer leaves the page without booking.
  const heldId = useRef<string | null>(null)
  useEffect(() => {
    heldId.current = booking ? null : (hold?.holdId ?? null)
  }, [hold, booking])
  useEffect(() => () => void (heldId.current && releaseHold(heldId.current)), [])

  const dropHold = () => {
    if (hold?.holdId) void releaseHold(hold.holdId)
    setHold(null)
  }

  const pickTime = (start: string) => {
    setNotice(null)
    holdSlot.mutate(
      { service: slug, addressId: addressId!, start, timeZone },
      {
        // Holding another time replaces the previous hold on the server.
        onSuccess: setHold,
        onError: (error) => {
          setHold(null)
          if (error instanceof ApiError && error.code === 'slot-unavailable') {
            setNotice('That time was just taken. Please pick another.')
            void slots.refetch()
          } else {
            setNotice(error.message)
          }
        },
      },
    )
  }

  const confirm = () => {
    if (!hold?.holdId) return
    createBooking.mutate(
      { holdId: hold.holdId, notes: notes.trim() || undefined, timeZone },
      {
        onSuccess: setBooking,
        onError: (error) => {
          if (
            error instanceof ApiError &&
            (error.code === 'slot-hold-not-found' || error.code === 'slot-unavailable')
          ) {
            setHold(null)
            setNotice('Your held time is no longer available. Please pick a time again.')
            void slots.refetch()
          }
        },
      },
    )
  }

  if (service.isPending) return <Skeleton height={300} radius="md" aria-label="Loading" />
  if (service.isError) {
    if (service.error instanceof ApiError && service.error.status === 404) return <NotFoundPage />
    return <QueryError error={service.error} onRetry={() => void service.refetch()} />
  }
  if (booking) return <BookingConfirmation booking={booking} timeZone={timeZone} />

  const s = service.data
  const slotList = slots.data?.slots ?? []

  return (
    <Stack gap="md" maw={760}>
      <Stack gap={4}>
        <Anchor component={Link} to={`/services/${slug}`} size="sm">
          ← {s.name}
        </Anchor>
        <PageTitle title={`Book ${s.name}`} />
        <Title order={2}>Book {s.name}</Title>
        <Group gap="sm">
          <Text fw={600}>{formatMoney(s.basePrice, s.currency)}</Text>
          <Group gap={4} c="dimmed">
            <IconClock size={16} aria-hidden />
            <Text size="sm">{formatDuration(s.durationMinutes)}</Text>
          </Group>
        </Group>
      </Stack>

      <Section n={1} title="Where">
        <AddressChooser
          value={addressId}
          onChange={(id) => {
            dropHold()
            setChosenAddress(id)
          }}
        />
      </Section>

      {addressId && (
        <Section n={2} title="When">
          <DayChooser
            days={days}
            value={date}
            onChange={(day) => {
              dropHold()
              setNotice(null)
              setDate(day)
            }}
          />
        </Section>
      )}

      {addressId && date && (
        <Section n={3} title="Time">
          {notice && (
            <Alert color="orange" icon={<IconAlertCircle size={18} />} role="alert">
              {notice}
            </Alert>
          )}
          {slots.isError ? (
            <QueryError error={slots.error} onRetry={() => void slots.refetch()} />
          ) : slots.isPending ? (
            <Skeleton height={40} radius="md" />
          ) : slotList.length === 0 ? (
            <Text c="dimmed">No free times on this day. Please try another date.</Text>
          ) : (
            <Chip.Group
              multiple={false}
              value={hold?.start ?? null}
              onChange={(start) => start && pickTime(start)}
            >
              <Group gap="xs" role="group" aria-label="Times">
                {slotList.map((slot) => (
                  <Chip key={slot.start} value={slot.start!} disabled={holdSlot.isPending}>
                    {formatTime(slot.start, timeZone)}
                  </Chip>
                ))}
              </Group>
            </Chip.Group>
          )}
        </Section>
      )}

      {hold && (
        <Section n={4} title="Confirm">
          <Group justify="space-between" wrap="wrap">
            <Text>
              {formatTime(hold.start, timeZone)}–{formatTime(hold.end, timeZone)}
            </Text>
            {expired ? (
              <Badge color="red" variant="light">
                Hold expired
              </Badge>
            ) : (
              <Badge variant="light" aria-live="polite">
                Held for {formatCountdown(secondsLeft)}
              </Badge>
            )}
          </Group>
          {expired && (
            <Alert color="red" role="alert">
              Your hold has expired. Please pick a time again.
            </Alert>
          )}
          <Textarea
            label="Notes for the provider (optional)"
            placeholder="e.g. leak under the kitchen sink, parking on the street"
            maxLength={500}
            autosize
            minRows={2}
            value={notes}
            onChange={(event) => setNotes(event.currentTarget.value)}
          />
          {createBooking.isError &&
            !(
              createBooking.error instanceof ApiError &&
              ['slot-hold-not-found', 'slot-unavailable'].includes(createBooking.error.code)
            ) && (
              <Alert color="red" role="alert">
                {createBooking.error.message}
              </Alert>
            )}
          <Group>
            <Button onClick={confirm} loading={createBooking.isPending} disabled={expired}>
              Confirm booking · {formatMoney(s.basePrice, s.currency)}
            </Button>
            <Button variant="default" onClick={dropHold}>
              Choose another time
            </Button>
          </Group>
          <Text size="xs" c="dimmed">
            Payment is simulated: the booking is marked paid straight away. Free cancellation up to
            24 hours before.
          </Text>
        </Section>
      )}
    </Stack>
  )
}
