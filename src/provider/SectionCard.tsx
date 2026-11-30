import { Alert, Button, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { IconCheck } from '@tabler/icons-react'
import type { ReactNode } from 'react'

/** A titled card with a Save button and saved/error feedback. */
export function SectionCard({
  title,
  description,
  children,
  onSave,
  saving,
  saved,
  error,
  saveLabel = 'Save',
  canSave = true,
}: {
  title: string
  description?: string
  children: ReactNode
  onSave: () => void
  saving: boolean
  saved: boolean
  error?: string | null
  saveLabel?: string
  canSave?: boolean
}) {
  return (
    <Paper withBorder p="lg" component="section" aria-label={title}>
      <Stack gap="sm">
        <Stack gap={2}>
          <Title order={3}>{title}</Title>
          {description && (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          )}
        </Stack>
        {children}
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        <Group gap="sm">
          <Button onClick={onSave} loading={saving} disabled={!canSave}>
            {saveLabel}
          </Button>
          {saved && !error && (
            <Group gap={4} c="teal">
              <IconCheck size={16} aria-hidden />
              <Text size="sm">Saved</Text>
            </Group>
          )}
        </Group>
      </Stack>
    </Paper>
  )
}
