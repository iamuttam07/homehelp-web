import {
  Alert,
  Anchor,
  Button,
  Paper,
  PasswordInput,
  SegmentedControl,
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
import { registerAndLogIn, type RegistrationInput } from './authApi'
import { homeFor, safeNext } from './redirects'
import { rules } from './validation'
import { PageTitle } from '../layout/PageTitle'

type FormValues = {
  role: RegistrationInput['role']
  fullName: string
  email: string
  password: string
  phone: string
}

export function RegisterPage() {
  const { user, setUser } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<FormValues>({
    mode: 'uncontrolled',
    initialValues: {
      role: params.get('role') === 'PROVIDER' ? 'PROVIDER' : 'CUSTOMER',
      fullName: '',
      email: '',
      password: '',
      phone: '',
    },
    validate: {
      fullName: rules.fullName,
      email: rules.email,
      password: rules.newPassword,
      phone: rules.phone,
    },
  })

  if (user && !submitting) {
    return <Navigate to={homeFor(user.role)} replace />
  }

  const submit = form.onSubmit(async (values) => {
    setError(null)
    setSubmitting(true)
    try {
      const me = await registerAndLogIn(values)
      setUser(me)
      // New providers start their onboarding; customers continue where they were going.
      const target = me.role === 'PROVIDER' ? '/provider/onboarding' : (next ?? homeFor(me.role))
      await navigate(target, { replace: true })
    } catch (e) {
      // On success the page is left, so `submitting` stays true until then; otherwise the
      // "already logged in" redirect below could win the race against our own navigation.
      setSubmitting(false)
      if (e instanceof ApiError && e.code === 'email-already-registered') {
        form.setFieldError('email', 'An account with this email already exists. Try logging in.')
      } else if (e instanceof ApiError && e.code === 'validation-failed') {
        form.setErrors(e.fieldErrors)
      } else {
        setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      }
    }
  })

  return (
    <Stack maw={460} mx="auto" py="xl">
      <PageTitle title="Sign up" />
      <Title order={2}>Sign up</Title>
      <Paper withBorder p="lg">
        <form onSubmit={submit} noValidate>
          <Stack>
            {error && (
              <Alert color="red" icon={<IconAlertCircle size={18} />} role="alert">
                {error}
              </Alert>
            )}
            <Stack gap={4}>
              <Text size="sm" fw={500} id="role-label">
                I want to
              </Text>
              <SegmentedControl
                aria-labelledby="role-label"
                fullWidth
                data={[
                  { value: 'CUSTOMER', label: 'Book services' },
                  { value: 'PROVIDER', label: 'Offer services' },
                ]}
                key={form.key('role')}
                {...form.getInputProps('role')}
              />
            </Stack>
            <TextInput
              label="Full name"
              autoComplete="name"
              key={form.key('fullName')}
              {...form.getInputProps('fullName')}
            />
            <TextInput
              label="Email"
              type="email"
              autoComplete="email"
              key={form.key('email')}
              {...form.getInputProps('email')}
            />
            <PasswordInput
              label="Password"
              description="8 to 72 characters"
              autoComplete="new-password"
              key={form.key('password')}
              {...form.getInputProps('password')}
            />
            <TextInput
              label="Phone (optional)"
              placeholder="+447700900123"
              type="tel"
              autoComplete="tel"
              key={form.key('phone')}
              {...form.getInputProps('phone')}
            />
            <Button type="submit" loading={submitting}>
              Create account
            </Button>
          </Stack>
        </form>
      </Paper>
      <Text size="sm" ta="center">
        Already have an account?{' '}
        <Anchor component={Link} to={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}>
          Log in
        </Anchor>
      </Text>
    </Stack>
  )
}
