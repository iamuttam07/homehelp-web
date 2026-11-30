import { Skeleton, Stack, Title } from '@mantine/core'

import { QueryError } from '../catalog/QueryError'
import { AreaSection } from './AreaSection'
import { AvailabilitySection } from './AvailabilitySection'
import { OnboardingStatusCard } from './OnboardingStatusCard'
import { ProfileSection } from './ProfileSection'
import {
  useAvailability,
  useOnboarding,
  useProviderProfile,
  useServiceArea,
  useSkills,
} from './queries'
import { SkillsSection } from './SkillsSection'
import { PageTitle } from '../layout/PageTitle'

/**
 * Everything a provider sets up before (and after) approval, on one page. Each section
 * loads and saves on its own; saving refreshes the checklist at the top.
 */
export function OnboardingPage() {
  const onboarding = useOnboarding()
  const profile = useProviderProfile()
  const skills = useSkills()
  const area = useServiceArea()
  const availability = useAvailability()

  const queries = [onboarding, profile, skills, area, availability]
  const failed = queries.find((q) => q.isError)
  if (failed?.error)
    return (
      <QueryError error={failed.error} onRetry={() => queries.forEach((q) => void q.refetch())} />
    )
  if (queries.some((q) => q.isPending)) {
    return (
      <Stack aria-label="Loading">
        <Skeleton height={160} radius="md" />
        <Skeleton height={240} radius="md" />
      </Stack>
    )
  }

  return (
    <Stack gap="lg" maw={900}>
      <PageTitle title="Onboarding" />
      <Title order={2}>Onboarding</Title>
      <OnboardingStatusCard onboarding={onboarding.data!} />
      <ProfileSection bio={profile.data!.bio} years={profile.data!.yearsOfExperience} />
      <SkillsSection initial={(skills.data ?? []).map((s) => s.slug!)} />
      <AreaSection
        initial={
          area.data
            ? {
                latitude: area.data.latitude!,
                longitude: area.data.longitude!,
                radiusKm: area.data.radiusKm!,
              }
            : null
        }
      />
      <AvailabilitySection
        initial={{
          timeZone: availability.data!.timeZone ?? 'Europe/London',
          windows: availability.data!.windows ?? [],
        }}
      />
    </Stack>
  )
}
