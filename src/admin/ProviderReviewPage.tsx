import {
  Alert,
  Anchor,
  Badge,
  Button,
  Group,
  List,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'

import { ApiError } from '../api/ApiError'
import { QueryError } from '../catalog/QueryError'
import { ReasonModal } from '../common/ReasonModal'
import { formatDuration, formatMoney } from '../format/format'
import { formatLongDate, userTimeZone } from '../format/time'
import { NotFoundPage } from '../pages/NotFoundPage'
import { ONBOARDING_STATUS } from '../provider/status'
import { DAYS } from '../provider/week'
import { useAdminProvider, useProviderDecision, type ProviderDetail } from './queries'
import { PageTitle } from '../layout/PageTitle'

const CHECKLIST = [
  { key: 'skills', label: 'services' },
  { key: 'serviceArea', label: 'service area' },
  { key: 'availability', label: 'weekly hours' },
] as const

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper withBorder p="lg" component="section" aria-label={title}>
      <Stack gap="xs">
        <Title order={4}>{title}</Title>
        {children}
      </Stack>
    </Paper>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack gap={0}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text>{children}</Text>
    </Stack>
  )
}

/** Approve, or reject with a reason, while the profile is waiting for review. */
function Decision({ provider }: { provider: ProviderDetail }) {
  const { approve, reject } = useProviderDecision(provider.userId!)
  const [rejecting, setRejecting] = useState(false)
  const missing = CHECKLIST.filter(({ key }) => !provider.checklist?.[key]).map((c) => c.label)

  return (
    <Paper withBorder p="lg">
      <Stack gap="xs">
        {missing.length > 0 && (
          <Alert color="orange" role="alert">
            This profile is missing its {missing.join(', ')}. Consider rejecting it with a reason so
            the provider can finish it.
          </Alert>
        )}
        <Group>
          <Button color="teal" onClick={() => approve.mutate()} loading={approve.isPending}>
            Approve
          </Button>
          <Button color="red" variant="light" onClick={() => setRejecting(true)}>
            Reject
          </Button>
        </Group>
        {approve.isError && (
          <Alert color="red" role="alert">
            {approve.error.message}
          </Alert>
        )}
      </Stack>
      <ReasonModal
        opened={rejecting}
        onClose={() => setRejecting(false)}
        title={`Reject ${provider.fullName}?`}
        explanation="The provider sees your reason, can fix their profile, and submit it again."
        keepLabel="Back"
        confirmLabel="Reject"
        onConfirm={(reason) => reject.mutate(reason, { onSuccess: () => setRejecting(false) })}
        pending={reject.isPending}
        error={reject.error?.message}
      />
    </Paper>
  )
}

/** A provider's full profile, for an admin deciding whether they can take jobs. */
export function ProviderReviewPage() {
  const { id = '' } = useParams()
  const provider = useAdminProvider(id)
  const timeZone = userTimeZone()

  if (provider.isPending) return <Skeleton height={320} radius="md" aria-label="Loading provider" />
  if (provider.isError) {
    if (provider.error instanceof ApiError && provider.error.status === 404) return <NotFoundPage />
    return <QueryError error={provider.error} onRetry={() => void provider.refetch()} />
  }

  const p = provider.data
  const status = ONBOARDING_STATUS[p.status ?? 'ONBOARDING']
  const area = p.serviceArea
  const windows = p.availability?.windows ?? []

  return (
    <Stack gap="md" maw={860}>
      <Anchor component={Link} to="/admin/providers" size="sm">
        ← Provider approvals
      </Anchor>
      <Group gap="sm">
        <PageTitle title={p.fullName} />
        <Title order={2}>{p.fullName}</Title>
        <Badge color={status.color} variant="light">
          {status.label}
        </Badge>
      </Group>

      {p.status === 'REJECTED' && p.rejectionReason && (
        <Alert color="orange" title="Sent back">
          Reason: {p.rejectionReason}
        </Alert>
      )}
      {p.status === 'APPROVED' && (
        <Alert color="teal" title="Approved">
          {p.reviewedAt ? `Approved on ${formatLongDate(p.reviewedAt, timeZone)}. ` : ''}
          Customers near this provider can book them.
        </Alert>
      )}

      <Section title="About">
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <Field label="Email">{p.email}</Field>
          <Field label="Phone">{p.phone ?? '—'}</Field>
          <Field label="Experience">
            {p.yearsOfExperience != null
              ? `${p.yearsOfExperience} ${p.yearsOfExperience === 1 ? 'year' : 'years'}`
              : '—'}
          </Field>
          <Field label="Submitted">
            {p.submittedAt ? formatLongDate(p.submittedAt, timeZone) : 'Not yet'}
          </Field>
        </SimpleGrid>
        {p.bio && <Field label="Bio">{p.bio}</Field>}
      </Section>

      <Section title="Services">
        {(p.skills ?? []).length === 0 ? (
          <Text c="dimmed">None chosen.</Text>
        ) : (
          <List spacing={4}>
            {p.skills!.map((skill) => (
              <List.Item key={skill.slug}>
                {skill.name}{' '}
                <Text span size="sm" c="dimmed">
                  · {skill.categoryName} · {formatMoney(skill.basePrice, skill.currency)} ·{' '}
                  {formatDuration(skill.durationMinutes)}
                </Text>
              </List.Item>
            ))}
          </List>
        )}
      </Section>

      <Section title="Service area">
        {area ? (
          <Text>
            Up to {area.radiusKm} km from{' '}
            <Anchor
              href={`https://www.openstreetmap.org/?mlat=${area.latitude}&mlon=${area.longitude}#map=13/${area.latitude}/${area.longitude}`}
              target="_blank"
              rel="noreferrer"
            >
              {area.latitude}, {area.longitude}
            </Anchor>
          </Text>
        ) : (
          <Text c="dimmed">Not set.</Text>
        )}
      </Section>

      <Section title="Weekly hours">
        {windows.length === 0 ? (
          <Text c="dimmed">Not set.</Text>
        ) : (
          <>
            <Text size="sm" c="dimmed">
              Time zone: {p.availability?.timeZone}
            </Text>
            <List spacing={4}>
              {DAYS.filter(({ day }) => windows.some((w) => w.dayOfWeek === day)).map(
                ({ day, label }) => (
                  <List.Item key={day}>
                    {label}:{' '}
                    {windows
                      .filter((w) => w.dayOfWeek === day)
                      .sort((a, b) => a.start.localeCompare(b.start))
                      .map((w) => `${w.start}–${w.end}`)
                      .join(', ')}
                  </List.Item>
                ),
              )}
            </List>
          </>
        )}
      </Section>

      {p.status === 'PENDING_REVIEW' && <Decision provider={p} />}
    </Stack>
  )
}
