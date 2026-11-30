import { Alert, Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core'
import { useState } from 'react'

/**
 * Asks for a required reason before a step that can't be undone (cancelling a job,
 * rejecting a provider). The reason is cleared each time the modal closes.
 */
export function ReasonModal({
  opened,
  onClose,
  title,
  explanation,
  confirmLabel,
  keepLabel,
  onConfirm,
  pending,
  error,
}: {
  opened: boolean
  onClose: () => void
  title: string
  explanation: string
  confirmLabel: string
  keepLabel: string
  onConfirm: (reason: string) => void
  pending: boolean
  error?: string | null
}) {
  const [reason, setReason] = useState('')
  const close = () => {
    setReason('')
    onClose()
  }

  return (
    <Modal opened={opened} onClose={close} title={title}>
      <Stack>
        <Text size="sm">{explanation}</Text>
        <Textarea
          label="Reason"
          required
          maxLength={500}
          autosize
          minRows={2}
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
        />
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            {keepLabel}
          </Button>
          <Button
            color="red"
            disabled={!reason.trim()}
            loading={pending}
            onClick={() => onConfirm(reason.trim())}
          >
            {confirmLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
