import { Card, Group, Pagination, Rating, Skeleton, Stack, Text, Title } from '@mantine/core'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'

import { QueryError } from '../catalog/QueryError'
import { formatLongDate, userTimeZone } from '../format/time'
import { useSession } from '../session/useSession'
import { useProviderReviews } from './queries'
import { PageTitle } from '../layout/PageTitle'

/** The logged-in provider's rating and reviews (the public reviews endpoint, with their own id). */
export function ProviderReviewsPage() {
  const { user } = useSession()
  const timeZone = useMemo(() => userTimeZone(), [])
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const reviews = useProviderReviews(user!.id, page)

  if (reviews.isError)
    return <QueryError error={reviews.error} onRetry={() => void reviews.refetch()} />
  if (reviews.isPending) return <Skeleton height={200} radius="md" aria-label="Loading reviews" />

  const r = reviews.data
  const items = r.reviews?.items ?? []

  return (
    <Stack gap="md" maw={860}>
      <PageTitle title="Reviews" />
      <Title order={2}>Reviews</Title>
      {r.reviewCount ? (
        <Group gap="sm">
          <Rating
            value={r.averageRating}
            fractions={10}
            readOnly
            aria-label={`Average ${r.averageRating} out of 5`}
          />
          <Text fw={600}>{r.averageRating?.toFixed(1)}</Text>
          <Text c="dimmed">
            from {r.reviewCount} {r.reviewCount === 1 ? 'review' : 'reviews'}
          </Text>
        </Group>
      ) : (
        <Text c="dimmed">
          No reviews yet. Customers can review a job once you mark it completed.
        </Text>
      )}
      <Stack gap="sm">
        {items.map((review) => (
          <Card
            key={review.bookingId}
            withBorder
            padding="md"
            aria-label={`Review from ${review.customerFirstName}`}
          >
            <Stack gap={4}>
              <Group gap="sm">
                <Rating
                  value={review.rating}
                  readOnly
                  size="sm"
                  aria-label={`Rated ${review.rating} out of 5`}
                />
                <Text size="sm" fw={500}>
                  {review.customerFirstName} · {review.serviceName}
                </Text>
              </Group>
              {review.comment && <Text>{review.comment}</Text>}
              <Text size="xs" c="dimmed">
                {formatLongDate(review.createdAt, timeZone)}
              </Text>
            </Stack>
          </Card>
        ))}
      </Stack>
      {(r.reviews?.totalPages ?? 0) > 1 && (
        <nav aria-label="Pages">
          <Pagination
            total={r.reviews!.totalPages!}
            value={page}
            onChange={(next) => setParams(next > 1 ? { page: String(next) } : {})}
          />
        </nav>
      )}
    </Stack>
  )
}
