import { Badge, Card, Group, Stack, Text } from '@mantine/core'
import { IconClock } from '@tabler/icons-react'
import { Link } from 'react-router'

import { formatDuration, formatMoney } from '../format/format'
import type { Service } from './queries'

export function ServiceCard({ service }: { service: Service }) {
  return (
    <Card
      withBorder
      padding="lg"
      component={Link}
      to={`/services/${service.slug}`}
      aria-label={service.name}
    >
      <Stack gap="xs" h="100%">
        <Badge variant="light" w="fit-content">
          {service.category?.name}
        </Badge>
        <Text fw={600}>{service.name}</Text>
        <Text size="sm" c="dimmed" lineClamp={2} style={{ flexGrow: 1 }}>
          {service.description}
        </Text>
        <Group justify="space-between">
          <Text fw={600}>from {formatMoney(service.basePrice, service.currency)}</Text>
          <Group gap={4} c="dimmed">
            <IconClock size={16} aria-hidden />
            <Text size="sm">{formatDuration(service.durationMinutes)}</Text>
          </Group>
        </Group>
      </Stack>
    </Card>
  )
}
