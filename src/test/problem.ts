import { HttpResponse } from 'msw'

/** A problem-details error response like the API sends. */
export function problem(status: number, type: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    {
      type: `urn:homehelp:problem:${type}`,
      title: type,
      status,
      detail: `${type} detail`,
      ...extra,
    },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}
