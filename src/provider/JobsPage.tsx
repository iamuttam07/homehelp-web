import {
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

import { StatusBadge } from '../bookings/StatusBadge'
import { STATUS_LABELS } from '../bookings/status'
import { QueryError } from '../catalog/QueryError'
import { formatMoney } from '../format/format'
import { formatLongDate, formatTime, userTimeZone } from '../format/time'
import { useJobs, type Job } from './queries'
import { PageTitle } from '../layout/PageTitle'

const FILTERS = [
  { value: '', label: 'All' },
  ...(['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const).map((s) => ({
    value: s,
    label: STATUS_LABELS[s],
  })),
]

function JobRow({ job, timeZone }: { job: Job; timeZone: string }) {
  return (
    <Card
      withBorder
      padding="md"
      component={Link}
      to={`/bookings/${job.id}`}
      aria-label={`${job.service?.name} for ${job.customer?.fullName}`}
    >
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Stack gap={2}>
          <Group gap="xs">
            <Text fw={600}>{job.service?.name}</Text>
            <StatusBadge status={job.status} />
          </Group>
          <Text size="sm">
            {formatLongDate(job.start, timeZone)}, {formatTime(job.start, timeZone)}–
            {formatTime(job.end, timeZone)}
          </Text>
          <Text size="sm" c="dimmed">
            {job.customer?.fullName} · {job.address?.line1}, {job.address?.postcode}
          </Text>
        </Stack>
        <Text fw={600}>{formatMoney(job.price?.amount, job.price?.currency)}</Text>
      </Group>
    </Card>
  )
}

/** The provider's jobs, soonest first; each opens the booking page with job actions. */
export function JobsPage() {
  const timeZone = useMemo(() => userTimeZone(), [])
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status = FILTERS.some((f) => f.value && f.value === statusParam)
    ? (statusParam as Job['status'])
    : undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const jobs = useJobs(status, page, timeZone)

  return (
    <Stack gap="md" maw={860}>
      <PageTitle title="Jobs" />
      <Title order={2}>Jobs</Title>
      <SegmentedControl
        data={FILTERS}
        value={status ?? ''}
        onChange={(value) => setParams(value ? { status: value } : {})}
        aria-label="Status"
        w="fit-content"
      />
      {jobs.isError ? (
        <QueryError error={jobs.error} onRetry={() => void jobs.refetch()} />
      ) : jobs.isPending ? (
        <Skeleton height={90} radius="md" aria-label="Loading jobs" />
      ) : (jobs.data.items ?? []).length === 0 ? (
        <Text c="dimmed">
          {status
            ? 'No jobs with this status.'
            : 'No jobs yet. Once you are approved, customers near you can book your services.'}
        </Text>
      ) : (
        <>
          <Stack gap="sm">
            {jobs.data.items!.map((job) => (
              <JobRow key={job.id} job={job} timeZone={timeZone} />
            ))}
          </Stack>
          {(jobs.data.totalPages ?? 0) > 1 && (
            <nav aria-label="Pages">
              <Pagination
                total={jobs.data.totalPages!}
                value={page}
                onChange={(next) =>
                  setParams({
                    ...(status ? { status } : {}),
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
