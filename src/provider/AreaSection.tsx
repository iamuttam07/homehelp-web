import { Slider, Stack, Text } from '@mantine/core'
import { useState } from 'react'

import { LocationPicker, type LatLng } from '../map/LocationPicker'
import { useProviderMutations, type ServiceArea } from './queries'
import { SectionCard } from './SectionCard'

/** Where I work: a base point and how far I travel from it. */
export function AreaSection({ initial }: { initial: ServiceArea | null }) {
  const { saveArea } = useProviderMutations()
  const [point, setPoint] = useState<LatLng | null>(
    initial ? { latitude: initial.latitude, longitude: initial.longitude } : null,
  )
  const [radiusKm, setRadiusKm] = useState(initial?.radiusKm ?? 5)

  return (
    <SectionCard
      title="Where you work"
      description="Pin your base (home or workshop) and how far you'll travel."
      onSave={() => point && saveArea.mutate({ ...point, radiusKm })}
      saving={saveArea.isPending}
      saved={saveArea.isSuccess}
      error={saveArea.error?.message}
      canSave={point !== null}
      saveLabel="Save area"
    >
      <LocationPicker
        value={point}
        onChange={setPoint}
        radiusKm={radiusKm}
        label="Your base"
        height={320}
      />
      <Stack gap={4}>
        <Text size="sm" fw={500} id="radius-label">
          Travel up to {radiusKm} km
        </Text>
        <Slider
          min={1}
          max={50}
          value={radiusKm}
          onChange={setRadiusKm}
          marks={[{ value: 1 }, { value: 10 }, { value: 25 }, { value: 50 }]}
          aria-labelledby="radius-label"
          thumbLabel="Travel radius in kilometres"
        />
      </Stack>
    </SectionCard>
  )
}
