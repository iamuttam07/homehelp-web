import {
  Badge,
  Card,
  Group,
  Pagination,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'

import { QueryError } from '../catalog/QueryError'
import { formatLongDate, userTimeZone } from '../format/time'
import type { OnboardingStatus } from '../provider/queries'
import { ONBOARDING_STATUS } from '../provider/status'
import { useAdminProviders, type ProviderSummary } from './queries'
import { PageTitle } from '../layout/PageTitle'

const STATUSES: OnboardingStatus[] = ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'ONBOARDING']
const FILTERS = STATUSES.map((s) => ({ value: s, label: ONBOARDING_STATUS[s].label }))

const EMPTY: Record<OnboardingStatus, string> = {
  PENDING_REVIEW: 'Nobody is waiting for review.',
  APPROVED: 'No approved providers yet.',
  REJECTED: 'No providers have been sent back.',
  ONBOARDING: 'No providers are setting up.',
}

function ProviderRow({ provider, timeZone }: { provider: ProviderSummary; timeZone: string }) {
  const status = ONBOARDING_STATUS[provider.status ?? 'ONBOARDING']
  return (
    <Card withBorder padding="md" component={Link} to={`/admin/providers/${provider.userId}`}>
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Stack gap={2}>
          <Group gap="xs">
            <Text fw={600}>{provider.fullName}</Text>
            <Badge color={status.color} variant="light">
              {status.label}
            </Badge>
          </Group>
          <Text size="sm" c="dimmed">
            {provider.email}
          </Text>
        </Stack>
        <Stack gap={2} align="flex-end">
          <Text size="sm">
            {provider.skillCount ?? 0} {provider.skillCount === 1 ? 'service' : 'services'}
          </Text>
          {provider.submittedAt && (
            <Text size="sm" c="dimmed">
              Submitted {formatLongDate(provider.submittedAt, timeZone)}
            </Text>
          )}
        </Stack>
      </Group>
    </Card>
  )
}

/** Providers by onboarding status; the default is the review queue, oldest first. */
export function ProviderQueuePage() {
  const timeZone = useMemo(() => userTimeZone(), [])
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status') as OnboardingStatus | null
  const status = statusParam && STATUSES.includes(statusParam) ? statusParam : 'PENDING_REVIEW'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const providers = useAdminProviders(status, page)

  return (
    <Stack gap="md" maw={860}>
      <PageTitle title="Provider approvals" />
      <Title order={2}>Provider approvals</Title>
      <SegmentedControl
        data={FILTERS}
        value={status}
        onChange={(value) => setParams(value === 'PENDING_REVIEW' ? {} : { status: value })}
        aria-label="Status"
        w="fit-content"
      />
      {providers.isError ? (
        <QueryError error={providers.error} onRetry={() => void providers.refetch()} />
      ) : providers.isPending ? (
        <Skeleton height={80} radius="md" aria-label="Loading providers" />
      ) : (providers.data.items ?? []).length === 0 ? (
        <Text c="dimmed">{EMPTY[status]}</Text>
      ) : (
        <>
          <Stack gap="sm">
            {providers.data.items!.map((provider) => (
              <ProviderRow key={provider.userId} provider={provider} timeZone={timeZone} />
            ))}
          </Stack>
          {(providers.data.totalPages ?? 0) > 1 && (
            <nav aria-label="Pages">
              <Pagination
                total={providers.data.totalPages!}
                value={page}
                onChange={(next) =>
                  setParams({
                    ...(status !== 'PENDING_REVIEW' ? { status } : {}),
                    ...(next > 1 ? { page: String(next) } : {}),
                  })
                }
              />
            </nav>
          )}
        </>
      )}
    </Stack>
  )
}
