import { Alert, Button, Group, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { IconCheck } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import { ApiError } from '../api/ApiError'
import { api, call } from '../api/client'
import { toCurrentUser } from '../auth/authApi'
import { rules } from '../auth/validation'
import { ROLE_LABELS } from '../layout/navigation'
import { useSession } from '../session/useSession'

/** Name and phone; email and role are shown but can't be changed here. */
export function ProfileForm() {
  const { user, setUser } = useSession()
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: { fullName: user?.fullName ?? '', phone: user?.phone ?? '' },
    validate: { fullName: rules.fullName, phone: rules.phone },
  })

  const save = useMutation({
    mutationFn: (values: { fullName: string; phone: string }) =>
      call(
        api.PUT('/api/users/me', {
          body: { fullName: values.fullName.trim(), phone: values.phone.trim() || undefined },
        }),
      ),
    onSuccess: (updated) => {
      const me = toCurrentUser(updated)
      setUser(me)
      form.setInitialValues({ fullName: me.fullName, phone: me.phone ?? '' })
      form.resetDirty()
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'validation-failed')
        form.setErrors(error.fieldErrors)
    },
  })

  if (!user) return null

  return (
    <Paper withBorder p="lg">
      <form onSubmit={form.onSubmit((values) => save.mutate(values))} noValidate>
        <Stack>
          <Title order={3}>Profile</Title>
          <Group gap="xl">
            <Stack gap={0}>
              <Text size="xs" c="dimmed">
                Email
              </Text>
              <Text>{user.email}</Text>
            </Stack>
            <Stack gap={0}>
              <Text size="xs" c="dimmed">
                Account type
              </Text>
              <Text>{ROLE_LABELS[user.role]}</Text>
            </Stack>
          </Group>
          <TextInput
            label="Full name"
            autoComplete="name"
            key={form.key('fullName')}
            {...form.getInputProps('fullName')}
          />
          <TextInput
            label="Phone (optional)"
            placeholder="+447700900123"
            type="tel"
            autoComplete="tel"
            key={form.key('phone')}
            {...form.getInputProps('phone')}
          />
          {save.isSuccess && !form.isDirty() && (
            <Alert color="teal" icon={<IconCheck size={18} />} role="status">
              Profile saved.
            </Alert>
          )}
          {save.isError &&
            !(save.error instanceof ApiError && save.error.code === 'validation-failed') && (
              <Alert color="red" role="alert">
                {save.error.message}
              </Alert>
            )}
          <Group>
            <Button type="submit" loading={save.isPending}>
              Save profile
            </Button>
          </Group>
        </Stack>
      </form>
    </Paper>
  )
}
