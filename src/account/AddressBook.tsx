import {
  Badge,
  Button,
  Card,
  Group,
  Modal,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { QueryError } from '../catalog/QueryError'
import { AddressForm } from './AddressForm'
import { MAX_ADDRESSES, useAddresses, useAddressMutations, type Address } from './queries'

type Editing = { mode: 'add' } | { mode: 'edit'; address: Address } | null

function oneLine(address: Address) {
  return [address.line1, address.line2, address.city, address.postcode].filter(Boolean).join(', ')
}

export function AddressBook() {
  const addresses = useAddresses()
  const { create, update, makeDefault, remove } = useAddressMutations()
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<Address | null>(null)

  const list = addresses.data ?? []
  const full = list.length >= MAX_ADDRESSES

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={3}>Addresses</Title>
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => setEditing({ mode: 'add' })}
          disabled={full || addresses.isPending}
        >
          Add address
        </Button>
      </Group>
      {full && (
        <Text size="sm" c="dimmed">
          You have the maximum of {MAX_ADDRESSES} addresses. Delete one to add another.
        </Text>
      )}

      {addresses.isError ? (
        <QueryError error={addresses.error} onRetry={() => void addresses.refetch()} />
      ) : addresses.isPending ? (
        <Skeleton height={110} radius="md" />
      ) : list.length === 0 ? (
        <Text c="dimmed">No addresses yet. Add one to book services there.</Text>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          {list.map((address) => (
            <Card
              key={address.id}
              withBorder
              padding="md"
              aria-label={address.label ?? oneLine(address)}
            >
              <Stack gap="xs" h="100%">
                <Group gap="xs">
                  <Text fw={600}>{address.label ?? 'Address'}</Text>
                  {address.isDefault && (
                    <Badge size="sm" variant="light">
                      Default
                    </Badge>
                  )}
                </Group>
                <Text size="sm" c="dimmed" style={{ flexGrow: 1 }}>
                  {oneLine(address)}
                </Text>
                <Group gap="xs">
                  <Button
                    size="compact-sm"
                    variant="light"
                    onClick={() => setEditing({ mode: 'edit', address })}
                  >
                    Edit
                  </Button>
                  {!address.isDefault && (
                    <Button
                      size="compact-sm"
                      variant="subtle"
                      loading={makeDefault.isPending && makeDefault.variables === address.id}
                      onClick={() => makeDefault.mutate(address.id!)}
                    >
                      Make default
                    </Button>
                  )}
                  <Button
                    size="compact-sm"
                    variant="subtle"
                    color="red"
                    onClick={() => setDeleting(address)}
                  >
                    Delete
                  </Button>
                </Group>
              </Stack>
            </Card>
          ))}
        </SimpleGrid>
      )}

      <Modal
        opened={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.mode === 'edit' ? 'Edit address' : 'Add address'}
        size="lg"
      >
        {editing && (
          <AddressForm
            address={editing.mode === 'edit' ? editing.address : undefined}
            onCancel={() => setEditing(null)}
            onSubmit={async (body) => {
              if (editing.mode === 'edit')
                await update.mutateAsync({ id: editing.address.id!, body })
              else await create.mutateAsync(body)
              setEditing(null)
            }}
          />
        )}
      </Modal>

      <Modal opened={deleting !== null} onClose={() => setDeleting(null)} title="Delete address?">
        {deleting && (
          <Stack>
            <Text size="sm">
              {oneLine(deleting)} will be removed.
              {deleting.isDefault && ' Your oldest other address becomes the default.'}
            </Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setDeleting(null)}>
                Keep it
              </Button>
              <Button
                color="red"
                loading={remove.isPending}
                onClick={() => remove.mutate(deleting.id!, { onSuccess: () => setDeleting(null) })}
              >
                Delete
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  )
}
