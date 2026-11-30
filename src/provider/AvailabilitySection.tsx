import { ActionIcon, Alert, Button, Group, List, Select, Stack, Text } from '@mantine/core'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import { useMemo, useState } from 'react'

import { ApiError } from '../api/ApiError'
import { useProviderMutations, type Availability, type DayOfWeek, type Window } from './queries'
import { SectionCard } from './SectionCard'
import { DAYS, MAX_WINDOWS_PER_DAY, QUARTER_HOURS, weekProblems } from './week'

function timeZones(current: string): string[] {
  const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  return all.includes(current) ? all : [current, ...all]
}

type Row = Window & { key: number }

/** Weekly working hours: up to four time ranges per day, in one time zone. */
export function AvailabilitySection({ initial }: { initial: Availability }) {
  const { saveAvailability } = useProviderMutations()
  const [timeZone, setTimeZone] = useState(initial.timeZone)
  const [rows, setRows] = useState<Row[]>(() => initial.windows.map((w, key) => ({ ...w, key })))
  const [nextKey, setNextKey] = useState(initial.windows.length)
  const zones = useMemo(() => timeZones(timeZone), [timeZone])

  const windows = rows.map(({ dayOfWeek, start, end }) => ({ dayOfWeek, start, end }))
  const problems = weekProblems(windows)

  const add = (day: DayOfWeek) => {
    const sameDay = rows
      .filter((r) => r.dayOfWeek === day)
      .sort((a, b) => a.start.localeCompare(b.start))
    const last = sameDay.at(-1)
    // A new range starts where the last one ended, or 09:00-17:00 for an empty day.
    const start = last ? last.end : '09:00'
    const end = last ? QUARTER_HOURS[Math.min(QUARTER_HOURS.indexOf(start) + 8, 95)] : '17:00'
    setRows([...rows, { key: nextKey, dayOfWeek: day, start, end }])
    setNextKey(nextKey + 1)
  }
  const update = (key: number, change: Partial<Window>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)))
  const remove = (key: number) => setRows(rows.filter((r) => r.key !== key))

  const serverProblems =
    saveAvailability.error instanceof ApiError &&
    saveAvailability.error.code === 'invalid-availability'
      ? (saveAvailability.error.problem.problems as string[])
      : null

  return (
    <SectionCard
      title="Weekly hours"
      description="When customers can book you, every week."
      onSave={() => saveAvailability.mutate({ timeZone, windows })}
      saving={saveAvailability.isPending}
      saved={saveAvailability.isSuccess}
      error={serverProblems ? null : saveAvailability.error?.message}
      canSave={problems.length === 0}
      saveLabel="Save hours"
    >
      <Select
        label="Time zone"
        data={zones}
        value={timeZone}
        onChange={(value) => value && setTimeZone(value)}
        searchable
        allowDeselect={false}
        w={{ base: '100%', sm: 300 }}
      />
      <Stack gap="xs">
        {DAYS.map(({ day, label }) => {
          const dayRows = rows.filter((r) => r.dayOfWeek === day)
          return (
            <Group
              key={day}
              align="flex-start"
              gap="sm"
              wrap="wrap"
              role="group"
              aria-label={label}
            >
              {/* The day with its Add button; on a phone the ranges wrap underneath. */}
              <Stack w={80} gap={4} align="flex-start" style={{ flexShrink: 0 }}>
                <Text pt={6} size="sm" fw={500}>
                  {label}
                </Text>
                <Button
                  size="compact-sm"
                  variant="subtle"
                  leftSection={<IconPlus size={14} />}
                  onClick={() => add(day)}
                  disabled={dayRows.length >= MAX_WINDOWS_PER_DAY}
                  aria-label={`Add hours on ${label}`}
                >
                  Add
                </Button>
              </Stack>
              <Stack gap={6} style={{ flexGrow: 1, minWidth: 250 }}>
                {dayRows.length === 0 && (
                  <Text size="sm" c="dimmed" pt={6}>
                    Not working
                  </Text>
                )}
                {dayRows.map((row) => (
                  <Group key={row.key} gap="xs" wrap="nowrap">
                    <Select
                      aria-label={`${label} start`}
                      data={QUARTER_HOURS}
                      value={row.start}
                      onChange={(value) => value && update(row.key, { start: value })}
                      searchable
                      allowDeselect={false}
                      w={88}
                    />
                    <Text size="sm">to</Text>
                    <Select
                      aria-label={`${label} end`}
                      data={QUARTER_HOURS}
                      value={row.end}
                      onChange={(value) => value && update(row.key, { end: value })}
                      searchable
                      allowDeselect={false}
                      w={88}
                    />
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={`Remove ${label} ${row.start}-${row.end}`}
                      onClick={() => remove(row.key)}
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                ))}
              </Stack>
            </Group>
          )
        })}
      </Stack>
      {(problems.length > 0 || serverProblems) && (
        <Alert color="red" role="alert" title="Please fix these">
          <List size="sm">
            {(problems.length > 0 ? problems : serverProblems!).map((p) => (
              <List.Item key={p}>{p}</List.Item>
            ))}
          </List>
        </Alert>
      )}
    </SectionCard>
  )
}
