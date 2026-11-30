import { Checkbox, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core'
import { useState } from 'react'

import { ApiError } from '../api/ApiError'
import { formatMoney } from '../format/format'
import { useAllServices, useProviderMutations } from './queries'
import { SectionCard } from './SectionCard'

/** Which catalog services I offer, grouped by category. */
export function SkillsSection({ initial }: { initial: string[] }) {
  const services = useAllServices()
  const { saveSkills } = useProviderMutations()
  const [selected, setSelected] = useState<string[]>(initial)

  const byCategory = new Map<string, NonNullable<typeof services.data>['items']>()
  for (const service of services.data?.items ?? []) {
    const name = service.category?.name ?? 'Other'
    byCategory.set(name, [...(byCategory.get(name) ?? []), service])
  }

  const error =
    saveSkills.error instanceof ApiError && saveSkills.error.code === 'unknown-services'
      ? `Some services are no longer offered: ${(saveSkills.error.problem.unknownSlugs as string[]).join(', ')}.`
      : saveSkills.error?.message

  return (
    <SectionCard
      title="Services you offer"
      description="Customers are matched with you for these."
      onSave={() => saveSkills.mutate(selected)}
      saving={saveSkills.isPending}
      saved={saveSkills.isSuccess}
      error={error}
      saveLabel={`Save services (${selected.length})`}
    >
      {services.isPending ? (
        <Skeleton height={160} radius="md" />
      ) : (
        <Checkbox.Group value={selected} onChange={setSelected} aria-label="Services">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
            {[...byCategory.entries()].map(([category, items]) => (
              <Stack key={category} gap={6}>
                <Text fw={600} size="sm">
                  {category}
                </Text>
                {items!.map((service) => (
                  <Checkbox
                    key={service.slug}
                    value={service.slug!}
                    label={`${service.name} · ${formatMoney(service.basePrice, service.currency)}`}
                  />
                ))}
              </Stack>
            ))}
          </SimpleGrid>
        </Checkbox.Group>
      )}
    </SectionCard>
  )
}
