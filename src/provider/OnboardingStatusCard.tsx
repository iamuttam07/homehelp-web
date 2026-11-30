import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core'
import { IconCheck, IconCircleDashed } from '@tabler/icons-react'

import { ApiError } from '../api/ApiError'
import { formatLongDate, userTimeZone } from '../format/time'
import { useProviderMutations, type Onboarding } from './queries'
import { ONBOARDING_STATUS } from './status'

const STATUS = ONBOARDING_STATUS

const CHECKLIST = [
  { key: 'skills', label: 'Choose the services you offer' },
  { key: 'serviceArea', label: 'Set where you work' },
  { key: 'availability', label: 'Add your weekly hours' },
] as const

export function OnboardingStatusCard({ onboarding }: { onboarding: Onboarding }) {
  const { submit } = useProviderMutations()
  const status = onboarding.status ?? 'ONBOARDING'
  const submitError =
    submit.error instanceof ApiError && submit.error.code === 'profile-incomplete'
      ? 'Finish the checklist first.'
      : submit.error?.message

  return (
    <Paper withBorder p="lg" component="section" aria-label="Status">
      <Stack gap="sm">
        <Group gap="sm">
          <Title order={3}>Your provider profile</Title>
          <Badge color={STATUS[status].color} variant="light">
            {STATUS[status].label}
          </Badge>
        </Group>

        {status === 'REJECTED' && onboarding.rejectionReason && (
          <Alert color="orange" title="An admin asked for changes">
            {onboarding.rejectionReason} Update your profile below, then submit again.
          </Alert>
        )}
        {status === 'PENDING_REVIEW' && (
          <Text size="sm">
            Submitted {formatLongDate(onboarding.submittedAt, userTimeZone())}. An admin will review
            it soon.
          </Text>
        )}
        {status === 'APPROVED' && (
          <Text size="sm">
            You're approved: customers near you can now book your services. You can keep editing
            below.
          </Text>
        )}

        <List spacing={6} size="sm" center>
          {CHECKLIST.map((item) => {
            const done = onboarding.checklist?.[item.key] ?? false
            return (
              <List.Item
                key={item.key}
                icon={
                  <ThemeIcon
                    color={done ? 'teal' : 'gray'}
                    variant={done ? 'filled' : 'light'}
                    size={20}
                    radius="xl"
                  >
                    {done ? <IconCheck size={14} /> : <IconCircleDashed size={14} />}
                  </ThemeIcon>
                }
                aria-label={`${item.label}: ${done ? 'done' : 'to do'}`}
              >
                {item.label}
              </List.Item>
            )
          })}
        </List>

        {(status === 'ONBOARDING' || status === 'REJECTED') && (
          <Group>
            <Button
              onClick={() => submit.mutate()}
              loading={submit.isPending}
              disabled={!onboarding.canSubmit}
            >
              Submit for review
            </Button>
            {!onboarding.canSubmit && (
              <Text size="sm" c="dimmed">
                Complete the checklist to submit.
              </Text>
            )}
          </Group>
        )}
        {submitError && (
          <Alert color="red" role="alert">
            {submitError}
          </Alert>
        )}
      </Stack>
    </Paper>
  )
}
