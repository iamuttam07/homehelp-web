import {
  Alert,
  Anchor,
  Badge,
  Button,
  Group,
  Paper,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { IconClock, IconInfoCircle } from '@tabler/icons-react'
import { Link, useParams } from 'react-router'

import { ApiError } from '../api/ApiError'
import { formatDuration, formatMoney } from '../format/format'
import { NotFoundPage } from '../pages/NotFoundPage'
import { useSession } from '../session/useSession'
import { useService } from './queries'
import { QueryError } from './QueryError'
import { PageTitle } from '../layout/PageTitle'

export function ServiceDetailPage() {
  const { slug = '' } = useParams()
  const { user } = useSession()
  const service = useService(slug)

  if (service.isPending) {
    return <Skeleton height={240} radius="md" aria-label="Loading service" />
  }
  if (service.isError) {
    if (service.error instanceof ApiError && service.error.status === 404) {
      return <NotFoundPage />
    }
    return <QueryError error={service.error} onRetry={() => void service.refetch()} />
  }

  const s = service.data
  const canBook = !user || user.role === 'CUSTOMER'

  return (
    <Stack gap="md" maw={720}>
      <Anchor component={Link} to={`/services?category=${s.category?.slug ?? ''}`} size="sm">
        ← {s.category?.name}
      </Anchor>
      <PageTitle title={s.name} />
      <Title order={2}>{s.name}</Title>
      <Group gap="sm">
        <Badge variant="light">{s.category?.name}</Badge>
        <Group gap={4} c="dimmed">
          <IconClock size={16} aria-hidden />
          <Text size="sm">{formatDuration(s.durationMinutes)}</Text>
        </Group>
      </Group>
      <Text>{s.description}</Text>
      <Paper withBorder p="md">
        <Group justify="space-between" wrap="wrap">
          <Stack gap={0}>
            <Text size="sm" c="dimmed">
              Starting price
            </Text>
            <Text size="xl" fw={700}>
              {formatMoney(s.basePrice, s.currency)}
            </Text>
          </Stack>
          {canBook && (
            <Button component={Link} to={`/book/${s.slug}`} size="md">
              Book this service
            </Button>
          )}
        </Group>
      </Paper>
      {!canBook && (
        <Alert icon={<IconInfoCircle size={18} />} color="gray">
          Only customer accounts can book services.
        </Alert>
      )}
    </Stack>
  )
}
