import { Card, Group, SimpleGrid, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core'
import { Link } from 'react-router'

import { CategoryIcon } from './categoryIcon'
import { useCategories } from './queries'

/** The categories as cards, each linking to its services. */
export function CategoryGrid() {
  const categories = useCategories()

  if (categories.isPending) {
    return (
      <SimpleGrid cols={{ base: 2, sm: 3 }}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} height={92} radius="md" />
        ))}
      </SimpleGrid>
    )
  }
  if (categories.isError) return null

  return (
    <SimpleGrid cols={{ base: 2, sm: 3 }}>
      {categories.data.map((category) => (
        <Card
          key={category.slug}
          withBorder
          padding="md"
          component={Link}
          to={`/services?category=${category.slug}`}
          aria-label={category.name}
        >
          <Group wrap="nowrap" gap="sm">
            <ThemeIcon variant="light" size="lg" radius="md">
              <CategoryIcon name={category.icon} size={20} />
            </ThemeIcon>
            <Stack gap={0}>
              <Text fw={600}>{category.name}</Text>
              <Text size="xs" c="dimmed">
                {category.serviceCount} {category.serviceCount === 1 ? 'service' : 'services'}
              </Text>
            </Stack>
          </Group>
        </Card>
      ))}
    </SimpleGrid>
  )
}
