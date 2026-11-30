import { NumberInput, Textarea } from '@mantine/core'
import { useState } from 'react'

import { useProviderMutations } from './queries'
import { SectionCard } from './SectionCard'

export function ProfileSection({ bio, years }: { bio?: string; years?: number }) {
  const { saveProfile } = useProviderMutations()
  const [text, setText] = useState(bio ?? '')
  const [experience, setExperience] = useState<number | string>(years ?? '')

  return (
    <SectionCard
      title="About you"
      description="Shown to admins reviewing your profile."
      onSave={() =>
        saveProfile.mutate({
          bio: text.trim() || undefined,
          yearsOfExperience: experience === '' ? undefined : Number(experience),
        })
      }
      saving={saveProfile.isPending}
      saved={saveProfile.isSuccess}
      error={saveProfile.error?.message}
    >
      <Textarea
        label="Bio (optional)"
        placeholder="e.g. Gas Safe registered plumber, 12 years in East London."
        maxLength={1000}
        autosize
        minRows={2}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
      />
      <NumberInput
        label="Years of experience (optional)"
        min={0}
        max={60}
        allowDecimal={false}
        value={experience}
        onChange={setExperience}
        w={220}
      />
    </SectionCard>
  )
}
