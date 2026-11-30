import { Button, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'
import { PageTitle } from '../layout/PageTitle'

export function ForbiddenPage() {
  return (
    <Stack align="center" gap="sm" py="xl" ta="center">
      <PageTitle title="No access" />
      <Title order={2}>No access</Title>
      <Text c="dimmed">Your account can't open this page.</Text>
      <Button component={Link} to="/" variant="light">
        Go home
      </Button>
    </Stack>
  )
}
