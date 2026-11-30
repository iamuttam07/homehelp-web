import { Badge } from '@mantine/core'

import type { BookingStatus } from './queries'
import { STATUS_COLORS, STATUS_LABELS } from './status'

export function StatusBadge({ status }: { status?: BookingStatus }) {
  if (!status) return null
  return (
    <Badge color={STATUS_COLORS[status]} variant="light">
      {STATUS_LABELS[status]}
    </Badge>
  )
}
