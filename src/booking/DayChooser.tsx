import { SimpleGrid, UnstyledButton, Text } from '@mantine/core'

import { formatDay } from '../format/time'

/** The next two weeks as buttons; today first. */
export function DayChooser({
  days,
  value,
  onChange,
}: {
  days: string[]
  value: string | null
  onChange: (day: string) => void
}) {
  return (
    <SimpleGrid cols={{ base: 4, xs: 7 }} spacing="xs" role="radiogroup" aria-label="Date">
      {days.map((day, i) => {
        const [weekday, ...rest] = formatDay(day).replace(',', '').split(' ')
        const selected = day === value
        return (
          <UnstyledButton
            key={day}
            role="radio"
            aria-checked={selected}
            aria-label={i === 0 ? `Today, ${formatDay(day)}` : formatDay(day)}
            onClick={() => onChange(day)}
            p="xs"
            style={{
              textAlign: 'center',
              borderRadius: 'var(--mantine-radius-md)',
              border: '1px solid var(--mantine-color-default-border)',
              background: selected ? 'var(--mantine-primary-color-filled)' : undefined,
              color: selected ? 'var(--mantine-color-white)' : undefined,
            }}
          >
            <Text size="xs" fw={500}>
              {i === 0 ? 'Today' : weekday}
            </Text>
            <Text size="sm" fw={700}>
              {rest.join(' ')}
            </Text>
          </UnstyledButton>
        )
      })}
    </SimpleGrid>
  )
}
