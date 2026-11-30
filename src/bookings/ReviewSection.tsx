import {
  Alert,
  Button,
  Group,
  Paper,
  Rating,
  Skeleton,
  Stack,
  Text,
  Textarea,
  Title,
} from '@mantine/core'
import { useState } from 'react'

import { useBookingActions, useReview, type Booking } from './queries'

/** For a completed booking: the customer's review, or a form to write one. */
export function ReviewSection({
  booking,
  timeZone,
  canWrite,
}: {
  booking: Booking
  timeZone: string
  canWrite: boolean
}) {
  const review = useReview(booking.id!, true)
  const { review: submit } = useBookingActions(booking.id!, timeZone)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')

  if (review.isPending) return <Skeleton height={100} radius="md" />
  if (review.isError) return null

  return (
    <Paper withBorder p="lg">
      <Stack gap="sm">
        <Title order={4}>Review</Title>
        {review.data ? (
          <>
            <Rating
              value={review.data.rating}
              readOnly
              aria-label={`Rated ${review.data.rating} out of 5`}
            />
            {review.data.comment && <Text>{review.data.comment}</Text>}
          </>
        ) : canWrite ? (
          <>
            <Text size="sm" c="dimmed">
              How was {booking.provider?.fullName ?? 'your provider'}?
            </Text>
            <Rating
              value={rating}
              onChange={setRating}
              size="lg"
              getSymbolLabel={(value) => `${value} ${value === 1 ? 'star' : 'stars'}`}
            />
            <Textarea
              label="Comment (optional)"
              maxLength={1000}
              autosize
              minRows={2}
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
            />
            {submit.isError && (
              <Alert color="red" role="alert">
                {submit.error.message}
              </Alert>
            )}
            <Group>
              <Button
                disabled={rating === 0}
                loading={submit.isPending}
                onClick={() => submit.mutate({ rating, comment: comment.trim() || undefined })}
              >
                Submit review
              </Button>
            </Group>
          </>
        ) : (
          <Text size="sm" c="dimmed">
            Not reviewed yet.
          </Text>
        )}
      </Stack>
    </Paper>
  )
}
