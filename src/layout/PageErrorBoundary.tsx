import { Button, Code, Group, Stack, Text, Title } from '@mantine/core'
import { Component, type ErrorInfo, type ReactNode } from 'react'

/** A chunk that no longer exists on the server, e.g. after a new version was deployed. */
function isStaleChunk(error: Error) {
  return /dynamically imported module|Failed to fetch|Importing a module script failed/i.test(
    error.message,
  )
}

/**
 * Catches a page that crashes while rendering, so the header and menu keep working. The
 * layout gives it a new key on every navigation, which clears the error.
 */
export class PageErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page crashed', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const stale = isStaleChunk(error)
    return (
      <Stack gap="sm" maw={560} role="alert">
        <title>Something went wrong · HomeHelp</title>
        <Title order={2}>Something went wrong</Title>
        <Text>
          {stale
            ? 'A newer version of HomeHelp is available, or the connection dropped while loading this page.'
            : 'This page hit an unexpected problem. Other pages still work.'}
        </Text>
        {!stale && <Code block>{error.message}</Code>}
        <Group>
          <Button onClick={() => window.location.reload()}>Reload the page</Button>
          <Button component="a" href="/" variant="default">
            Go home
          </Button>
        </Group>
      </Stack>
    )
  }
}
