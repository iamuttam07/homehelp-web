/** The prefix of every HomeHelp problem `type`. */
const TYPE_PREFIX = 'urn:homehelp:problem:'

/** A problem details body (RFC 9457) as the API returns it. */
export interface Problem {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  errors?: { field: string; message: string }[]
  [extra: string]: unknown
}

/**
 * Any failed API call. {@link code} is the short problem type, e.g. `slot-unavailable`,
 * which is what screens should switch on.
 */
export class ApiError extends Error {
  readonly status: number

  readonly code: string

  readonly problem: Problem

  constructor(status: number, problem: Problem) {
    super(problem.detail ?? problem.title ?? `Request failed (HTTP ${status})`)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
    this.code = problem.type?.startsWith(TYPE_PREFIX)
      ? problem.type.slice(TYPE_PREFIX.length)
      : `http-${status}`
  }

  /** The server couldn't be reached (offline, API down, CORS). */
  static network(cause: unknown): ApiError {
    const error = new ApiError(0, {
      title: 'Network error',
      detail: "Can't reach the HomeHelp server. Check your connection and try again.",
    })
    ;(error as { cause?: unknown }).cause = cause
    return error
  }

  get isNetworkError(): boolean {
    return this.status === 0
  }

  /**
   * Field errors from a `validation-failed` problem, keyed by field name, ready for a
   * form library (e.g. Mantine's `form.setErrors`). Several messages for one field are joined.
   */
  get fieldErrors(): Record<string, string> {
    const result: Record<string, string> = {}
    for (const { field, message } of this.problem.errors ?? []) {
      result[field] = result[field] ? `${result[field]}; ${message}` : message
    }
    return result
  }
}

/** Builds an ApiError from a failed response, whatever its body is. */
export async function toApiError(response: Response): Promise<ApiError> {
  let problem: Problem = {}
  try {
    const body: unknown = await response.clone().json()
    if (body && typeof body === 'object') problem = body as Problem
  } catch {
    // Not JSON (e.g. a proxy error page): fall back to the status.
  }
  return new ApiError(response.status, problem)
}
