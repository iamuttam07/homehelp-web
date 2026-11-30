import { Button, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'
import { PageTitle } from '../layout/PageTitle'

export function NotFoundPage() {
  return (
    <Stack align="center" gap="sm" py="xl" ta="center">
      <PageTitle title="Page not found" />
      <Title order={2}>Page not found</Title>
      <Text c="dimmed">The page you're looking for doesn't exist.</Text>
      <Button component={Link} to="/" variant="light">
        Go home
      </Button>
    </Stack>
  )
}
