import { Stack, Title } from '@mantine/core'

import { AddressBook } from './AddressBook'
import { ProfileForm } from './ProfileForm'
import { PageTitle } from '../layout/PageTitle'

export function AccountPage() {
  return (
    <Stack gap="xl" maw={860}>
      <PageTitle title="Account" />
      <Title order={2}>Account</Title>
      <ProfileForm />
      <AddressBook />
    </Stack>
  )
}
