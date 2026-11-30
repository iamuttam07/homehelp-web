import { act, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { tokenStore } from '../api/tokenStore'
import { renderApp, userWithRole } from '../test/render'

describe('session', () => {
  it('logs out in the UI when the tokens are cleared (e.g. a failed refresh or another tab)', () => {
    tokenStore.set({ accessToken: 'a', refreshToken: 'r' })
    renderApp({ user: userWithRole('CUSTOMER') })
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()

    act(() => tokenStore.clear())

    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Log in' }),
    ).toBeInTheDocument()
  })
})
