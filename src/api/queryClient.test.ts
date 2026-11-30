import { describe, expect, it } from 'vitest'

import { ApiError } from './ApiError'
import { createQueryClient } from './queryClient'

describe('query retries', () => {
  const retry = createQueryClient().getDefaultOptions().queries?.retry as (
    failureCount: number,
    error: unknown,
  ) => boolean

  it('retries network trouble and server errors, at most twice', () => {
    expect(retry(0, ApiError.network(new TypeError('offline')))).toBe(true)
    expect(retry(1, new ApiError(503, {}))).toBe(true)
    expect(retry(2, new ApiError(503, {}))).toBe(false)
  })

  it('never retries answers like 404 or 409', () => {
    expect(retry(0, new ApiError(404, {}))).toBe(false)
    expect(retry(0, new ApiError(409, {}))).toBe(false)
  })
})
