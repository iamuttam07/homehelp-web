import { Button, Modal, Radio, Skeleton, Stack, Text } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { useState } from 'react'

import { AddressForm } from '../account/AddressForm'
import { MAX_ADDRESSES, useAddresses, useAddressMutations, type Address } from '../account/queries'
import { QueryError } from '../catalog/QueryError'

function oneLine(address: Address) {
  return [address.line1, address.line2, address.city, address.postcode].filter(Boolean).join(', ')
}

/** Choose one of my addresses, or add one right here. */
export function AddressChooser({
  value,
  onChange,
}: {
  value: string | null
  onChange: (addressId: string) => void
}) {
  const addresses = useAddresses()
  const { create } = useAddressMutations()
  const [adding, setAdding] = useState(false)

  if (addresses.isPending) return <Skeleton height={80} radius="md" />
  if (addresses.isError) {
    return <QueryError error={addresses.error} onRetry={() => void addresses.refetch()} />
  }

  const list = addresses.data
  return (
    <Stack gap="sm">
      {list.length === 0 ? (
        <Text c="dimmed">Add the address where the service should happen.</Text>
      ) : (
        <Radio.Group value={value} onChange={onChange} aria-label="Address">
          <Stack gap="xs">
            {list.map((address) => (
              <Radio.Card key={address.id} value={address.id!} p="sm" radius="md">
                <Radio.Indicator style={{ float: 'left', marginRight: 12 }} />
                <Text fw={600} size="sm">
                  {address.label ?? 'Address'}
                  {address.isDefault ? ' · Default' : ''}
                </Text>
                <Text size="sm" c="dimmed">
                  {oneLine(address)}
                </Text>
              </Radio.Card>
            ))}
          </Stack>
        </Radio.Group>
      )}
      {list.length < MAX_ADDRESSES && (
        <Button
          variant="light"
          leftSection={<IconPlus size={16} />}
          onClick={() => setAdding(true)}
          w="fit-content"
        >
          Add an address
        </Button>
      )}
      <Modal opened={adding} onClose={() => setAdding(false)} title="Add address" size="lg">
        {adding && (
          <AddressForm
            onCancel={() => setAdding(false)}
            onSubmit={async (body) => {
              const created = await create.mutateAsync(body)
              setAdding(false)
              if (created.id) onChange(created.id)
            }}
          />
        )}
      </Modal>
    </Stack>
  )
}
