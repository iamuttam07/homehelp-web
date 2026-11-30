import { Alert, Button, Group, SimpleGrid, Stack, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useState } from 'react'

import { ApiError } from '../api/ApiError'
import { LocationPicker, type LatLng } from '../map/LocationPicker'
import type { Address, AddressInput } from './queries'

type Values = {
  label: string
  line1: string
  line2: string
  city: string
  postcode: string
  countryCode: string
  location: LatLng | null
}

const max = (n: number, label: string) => (value: string) =>
  value.trim().length > n ? `${label} can be at most ${n} characters` : null
const required = (n: number, label: string) => (value: string) =>
  !value.trim() ? `Enter the ${label.toLowerCase()}` : max(n, label)(value)

/** The same rules the API checks for an address. */
const validate = {
  label: max(50, 'Label'),
  line1: required(200, 'Address line 1'),
  line2: max(200, 'Address line 2'),
  city: required(100, 'City'),
  postcode: required(20, 'Postcode'),
  countryCode: (value: string) =>
    /^[A-Za-z]{2}$/.test(value.trim()) ? null : 'Use a 2-letter country code, e.g. GB',
  location: (value: LatLng | null) => (value ? null : 'Pick the location on the map'),
}

/** Adds or edits an address. Server field errors land on the matching fields. */
export function AddressForm({
  address,
  onSubmit,
  onCancel,
}: {
  address?: Address
  onSubmit: (body: AddressInput) => Promise<unknown>
  onCancel: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const form = useForm<Values>({
    initialValues: {
      label: address?.label ?? '',
      line1: address?.line1 ?? '',
      line2: address?.line2 ?? '',
      city: address?.city ?? '',
      postcode: address?.postcode ?? '',
      countryCode: address?.countryCode ?? 'GB',
      location:
        address?.latitude !== undefined && address.longitude !== undefined
          ? { latitude: address.latitude, longitude: address.longitude }
          : null,
    },
    validate,
  })

  const submit = form.onSubmit(async (values) => {
    setError(null)
    setSaving(true)
    try {
      await onSubmit({
        label: values.label.trim() || undefined,
        line1: values.line1.trim(),
        line2: values.line2.trim() || undefined,
        city: values.city.trim(),
        postcode: values.postcode.trim(),
        countryCode: values.countryCode.trim().toUpperCase(),
        latitude: values.location!.latitude,
        longitude: values.location!.longitude,
      })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'validation-failed') {
        const { latitude, longitude, ...fields } = e.fieldErrors
        form.setErrors({ ...fields, location: latitude ?? longitude })
      } else if (e instanceof ApiError && e.code === 'address-limit-reached') {
        setError('You already have the maximum of 10 addresses. Delete one first.')
      } else {
        setError(e instanceof Error ? e.message : 'Something went wrong.')
      }
    } finally {
      setSaving(false)
    }
  })

  return (
    <form onSubmit={submit} noValidate>
      <Stack>
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        <TextInput
          label="Label (optional)"
          placeholder="Home, Work, Mum's flat"
          {...form.getInputProps('label')}
        />
        <TextInput
          label="Address line 1"
          autoComplete="address-line1"
          {...form.getInputProps('line1')}
        />
        <TextInput
          label="Address line 2 (optional)"
          autoComplete="address-line2"
          {...form.getInputProps('line2')}
        />
        <SimpleGrid cols={{ base: 1, xs: 3 }}>
          <TextInput label="City" autoComplete="address-level2" {...form.getInputProps('city')} />
          <TextInput
            label="Postcode"
            autoComplete="postal-code"
            {...form.getInputProps('postcode')}
          />
          <TextInput
            label="Country code"
            autoComplete="country"
            maxLength={2}
            {...form.getInputProps('countryCode')}
          />
        </SimpleGrid>
        <LocationPicker
          value={form.getValues().location}
          onChange={(point) => form.setFieldValue('location', point)}
          error={form.errors.location as string | undefined}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save address
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
