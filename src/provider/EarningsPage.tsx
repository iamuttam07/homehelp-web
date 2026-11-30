import { Paper, SimpleGrid, Skeleton, Stack, Text, Title } from '@mantine/core'

import { QueryError } from '../catalog/QueryError'
import { formatMoney } from '../format/format'
import { useEarnings } from './queries'
import { PageTitle } from '../layout/PageTitle'

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Paper withBorder p="md" aria-label={label}>
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text size="xl" fw={700}>
        {value}
      </Text>
      {note && (
        <Text size="xs" c="dimmed">
          {note}
        </Text>
      )}
    </Paper>
  )
}

/** What the provider has earned from (simulated) payments, after the platform's commission. */
export function EarningsPage() {
  const earnings = useEarnings()

  if (earnings.isError)
    return <QueryError error={earnings.error} onRetry={() => void earnings.refetch()} />
  if (earnings.isPending) return <Skeleton height={200} radius="md" aria-label="Loading earnings" />

  const e = earnings.data
  const money = (amount?: number) => formatMoney(amount ?? 0, e.currency)

  return (
    <Stack gap="md" maw={860}>
      <PageTitle title="Earnings" />
      <Title order={2}>Earnings</Title>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <Stat label="Net earnings" value={money(e.netEarnings)} note="After commission" />
        <Stat
          label="Earned"
          value={money(e.earnedAmount)}
          note={`${e.completedJobs} completed ${e.completedJobs === 1 ? 'job' : 'jobs'}, ${e.lateCancellations} late-cancellation ${e.lateCancellations === 1 ? 'fee' : 'fees'}`}
        />
        <Stat
          label="Commission"
          value={money(e.commission)}
          note={`${e.commissionPercent}% kept by HomeHelp`}
        />
      </SimpleGrid>
      <Stat
        label="Upcoming"
        value={money(e.upcomingAmount)}
        note={`${e.upcomingJobs} paid ${e.upcomingJobs === 1 ? 'job' : 'jobs'} not done yet (not earned until completed)`}
      />
      <Text size="xs" c="dimmed">
        Payments are simulated; no money moves. Payouts aren't part of this version.
      </Text>
    </Stack>
  )
}
