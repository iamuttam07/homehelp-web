import {
  Button,
  Chip,
  Group,
  NumberInput,
  Pagination,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedCallback } from '@mantine/hooks'
import { IconSearch } from '@tabler/icons-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { readFilters, writeFilters } from './filters'
import { SORTS, useCategories, useServices, type ServiceFilters, type Sort } from './queries'
import { QueryError } from './QueryError'
import { ServiceCard } from './ServiceCard'
import { PageTitle } from '../layout/PageTitle'

const DURATIONS = [
  { value: '', label: 'Any length' },
  { value: '30', label: 'Up to 30 min' },
  { value: '60', label: 'Up to 1 hr' },
  { value: '120', label: 'Up to 2 hr' },
  { value: '240', label: 'Up to 4 hr' },
]

export function ServicesPage() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const categories = useCategories()

  // Changing any filter goes back to the first page.
  const update = (changes: Partial<ServiceFilters>) =>
    setParams(writeFilters({ ...filters, page: 1, ...changes }))

  // Search waits until typing pauses, then updates the address.
  const [search, setSearch] = useState(filters.q ?? '')
  const applySearch = useDebouncedCallback((text: string) => {
    const q = text.trim() || undefined
    if (q !== filters.q) update({ q })
  }, 300)

  const priceError =
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
      ? 'Max must be at least the min'
      : null
  const services = useServices(filters, priceError === null)
  const page = services.data
  const filtered =
    filters.category ||
    filters.q ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined ||
    filters.maxDuration !== undefined

  const clearFilters = () => {
    setSearch('')
    setParams(new URLSearchParams())
  }

  return (
    <Stack gap="lg">
      <PageTitle title="Services" />
      <Title order={2}>Services</Title>

      <Chip.Group
        multiple={false}
        value={filters.category ?? ''}
        onChange={(value) => update({ category: value || undefined })}
      >
        <Group gap="xs" aria-label="Categories" role="group">
          <Chip value="">All</Chip>
          {categories.data?.map((category) => (
            <Chip key={category.slug} value={category.slug ?? ''}>
              {category.name}
            </Chip>
          ))}
        </Group>
      </Chip.Group>

      <Group align="flex-start" gap="sm" wrap="wrap">
        <TextInput
          label="Search"
          placeholder="e.g. leak, haircut"
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            applySearch(event.currentTarget.value)
          }}
          w={{ base: '100%', sm: 240 }}
        />
        <NumberInput
          label="Min price (£)"
          min={0}
          value={filters.minPrice ?? ''}
          onChange={(value) => update({ minPrice: value === '' ? undefined : Number(value) })}
          w={130}
        />
        <NumberInput
          label="Max price (£)"
          min={0}
          value={filters.maxPrice ?? ''}
          onChange={(value) => update({ maxPrice: value === '' ? undefined : Number(value) })}
          error={priceError}
          w={130}
        />
        <Select
          label="Length"
          data={DURATIONS}
          value={filters.maxDuration !== undefined ? String(filters.maxDuration) : ''}
          onChange={(value) => update({ maxDuration: value ? Number(value) : undefined })}
          allowDeselect={false}
          w={150}
        />
        <Select
          label="Sort by"
          data={Object.entries(SORTS).map(([value, label]) => ({ value, label }))}
          value={filters.sort}
          onChange={(value) => update({ sort: (value as Sort) ?? 'name' })}
          allowDeselect={false}
          w={180}
        />
      </Group>

      {services.isError ? (
        <QueryError error={services.error} onRetry={() => void services.refetch()} />
      ) : services.isPending && priceError === null ? (
        <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} aria-label="Loading services">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height={170} radius="md" />
          ))}
        </SimpleGrid>
      ) : page && page.items && page.items.length > 0 ? (
        <>
          <Text size="sm" c="dimmed">
            {page.totalItems} {page.totalItems === 1 ? 'service' : 'services'}
          </Text>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>
            {page.items.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </SimpleGrid>
          {(page.totalPages ?? 0) > 1 && (
            <nav aria-label="Pages">
              <Pagination
                total={page.totalPages ?? 1}
                value={filters.page}
                onChange={(next) => setParams(writeFilters({ ...filters, page: next }))}
              />
            </nav>
          )}
        </>
      ) : priceError ? null : (
        <Stack align="flex-start" gap="xs">
          <Text>No services match.</Text>
          {filtered && (
            <Button variant="light" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </Stack>
      )}
    </Stack>
  )
}
