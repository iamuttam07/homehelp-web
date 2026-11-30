import { Alert, Button, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { IconCircleCheck } from '@tabler/icons-react'
import { Link } from 'react-router'

import { formatMoney } from '../format/format'
import { formatLongDate, formatTime } from '../format/time'
import type { Booking } from './queries'

export function BookingConfirmation({ booking, timeZone }: { booking: Booking; timeZone: string }) {
  const address = booking.address
  return (
    <Stack gap="md" maw={640}>
      <Alert color="teal" icon={<IconCircleCheck size={20} />} title="Booking confirmed">
        Your provider has been assigned. You'll find this booking under My bookings.
      </Alert>
      <Paper withBorder p="lg">
        <Stack gap="xs">
          <Title order={3}>{booking.service?.name}</Title>
          <Text>
            {formatLongDate(booking.start, timeZone)}, {formatTime(booking.start, timeZone)}–
            {formatTime(booking.end, timeZone)}
          </Text>
          <Text c="dimmed">
            {[address?.line1, address?.line2, address?.city, address?.postcode]
              .filter(Boolean)
              .join(', ')}
          </Text>
          {booking.provider?.fullName && (
            <Text size="sm">Provider: {booking.provider.fullName}</Text>
          )}
          <Text size="sm">
            Paid {formatMoney(booking.payment?.amount, booking.payment?.currency)}
            {booking.payment?.reference ? ` · ref ${booking.payment.reference}` : ''}
          </Text>
        </Stack>
      </Paper>
      <Group>
        <Button component={Link} to={`/bookings/${booking.id}`}>
          View booking
        </Button>
        <Button component={Link} to="/bookings" variant="default">
          My bookings
        </Button>
      </Group>
    </Stack>
  )
}
