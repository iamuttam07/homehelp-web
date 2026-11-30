import { Button, Group, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

import { CategoryGrid } from '../catalog/CategoryGrid'

import { useSession } from '../session/useSession'
import { PageTitle } from '../layout/PageTitle'

export function HomePage() {
  const { user } = useSession()

  return (
    <Stack gap="xl" py="xl">
      <Stack gap="md" maw={640}>
        <PageTitle />
        <Title order={1}>Home services, booked in minutes</Title>
        <Text size="lg" c="dimmed">
          Cleaning, plumbing, electrical work, salon at home, and more, from verified local
          professionals.
        </Text>
        <Group>
          {(!user || user.role === 'CUSTOMER') && (
            <Button component={Link} to="/services" size="md">
              Browse services
            </Button>
          )}
          {user?.role === 'CUSTOMER' && (
            <Button component={Link} to="/bookings" size="md" variant="default">
              My bookings
            </Button>
          )}
          {user?.role === 'PROVIDER' && (
            <Button component={Link} to="/provider/jobs" size="md">
              My jobs
            </Button>
          )}
          {user?.role === 'ADMIN' && (
            <Button component={Link} to="/admin/providers" size="md">
              Provider approvals
            </Button>
          )}
          {!user && (
            <Button component={Link} to="/register?role=PROVIDER" size="md" variant="default">
              Become a provider
            </Button>
          )}
        </Group>
      </Stack>
      {(!user || user.role === 'CUSTOMER') && (
        <Stack gap="sm">
          <Title order={3}>Popular categories</Title>
          <CategoryGrid />
        </Stack>
      )}
    </Stack>
  )
}
