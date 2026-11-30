import {
  Alert,
  Anchor,
  Button,
  Code,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { IconAlertCircle } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'

import { ApiError } from '../api/ApiError'
import { useSession } from '../session/useSession'
import { logIn } from './authApi'
import { homeFor, safeNext } from './redirects'
import { rules } from './validation'
import { PageTitle } from '../layout/PageTitle'

export function LoginPage() {
  const { user, setUser } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm({
    mode: 'uncontrolled',
    initialValues: { email: '', password: '' },
    validate: { email: rules.email, password: rules.loginPassword },
  })

  if (user && !submitting) {
    return <Navigate to={next ?? homeFor(user.role)} replace />
  }

  const submit = form.onSubmit(async ({ email, password }) => {
    setError(null)
    setSubmitting(true)
    try {
      const me = await logIn(email.trim(), password)
      setUser(me)
      await navigate(next ?? homeFor(me.role), { replace: true })
    } catch (e) {
      // On success the page is left, so `submitting` stays true until then; otherwise the
      // "already logged in" redirect below could win the race against our own navigation.
      setSubmitting(false)
      setError(
        e instanceof ApiError && e.code === 'invalid-credentials'
          ? 'The email or password is incorrect.'
          : e instanceof Error
            ? e.message
            : 'Something went wrong. Please try again.',
      )
    }
  })

  return (
    <Stack maw={420} mx="auto" py="xl">
      <PageTitle title="Log in" />
      <Title order={2}>Log in</Title>
      <Paper withBorder p="lg">
        <form onSubmit={submit} noValidate>
          <Stack>
            {error && (
              <Alert color="red" icon={<IconAlertCircle size={18} />} role="alert">
                {error}
              </Alert>
            )}
            <TextInput
              label="Email"
              type="email"
              autoComplete="email"
              key={form.key('email')}
              {...form.getInputProps('email')}
            />
            <PasswordInput
              label="Password"
              autoComplete="current-password"
              key={form.key('password')}
              {...form.getInputProps('password')}
            />
            <Button type="submit" loading={submitting}>
              Log in
            </Button>
          </Stack>
        </form>
      </Paper>
      <Text size="sm" ta="center">
        New to HomeHelp?{' '}
        <Anchor
          component={Link}
          to={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}
        >
          Create an account
        </Anchor>
      </Text>
      {import.meta.env.DEV && (
        <Text size="xs" c="dimmed" ta="center">
          Demo data: <Code>demo.customer@homehelp.dev</Code> / <Code>demo-password</Code> (start the
          API with <Code>HOMEHELP_DEMO_DATA=true</Code>)
        </Text>
      )}
    </Stack>
  )
}
