import { http, HttpResponse } from 'msw'

import type { CurrentUser } from '../session/types'
import { problem } from './problem'
import { API, server } from './server'

export { problem }

/**
 * A fake login: the given email/password get tokens, and GET /api/users/me returns
 * {@code user} for that access token. Returns the recorded request bodies.
 */
export function mockLogin(user: CurrentUser, password = 'correct-horse-1') {
  const logins: unknown[] = []
  server.use(
    http.post(`${API}/api/auth/login`, async ({ request }) => {
      const body = (await request.json()) as { email: string; password: string }
      logins.push(body)
      return body.email === user.email && body.password === password
        ? HttpResponse.json({
            accessToken: 'access-1',
            tokenType: 'Bearer',
            expiresIn: 900,
            refreshToken: 'refresh-1',
            refreshExpiresIn: 1209600,
          })
        : problem(401, 'invalid-credentials')
    }),
    http.get(`${API}/api/users/me`, ({ request }) =>
      request.headers.get('Authorization') === 'Bearer access-1'
        ? HttpResponse.json(user)
        : problem(401, 'invalid-token'),
    ),
  )
  return { logins }
}
