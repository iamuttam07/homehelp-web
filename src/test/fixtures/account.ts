import { http, HttpResponse } from 'msw'

import type { Address, AddressInput } from '../../account/queries'
import { problem } from '../problem'

const API = 'http://localhost:8080'

/** In-memory addresses with the backend's rules; cleared after every test. */
let addresses: (Address & { createdAt: string })[] = []
let nextId = 1
let clock = 0

export function resetAccount() {
  addresses = []
  nextId = 1
  clock = 0
}

/** Seeds addresses directly (the first becomes the default). */
export function seedAddresses(inputs: AddressInput[]) {
  inputs.forEach((input) => add(input))
}

function add(input: AddressInput): Address {
  const address = {
    ...input,
    id: `a${nextId++}`,
    countryCode: input.countryCode.toUpperCase(),
    isDefault: addresses.length === 0,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, clock++)).toISOString(),
  }
  addresses.push(address)
  return address
}

function sorted() {
  return [...addresses].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault) || a.createdAt.localeCompare(b.createdAt),
  )
}

export const accountHandlers = [
  http.put(`${API}/api/users/me`, async ({ request }) => {
    const body = (await request.json()) as { fullName: string; phone?: string }
    return HttpResponse.json({
      id: '00000000-0000-0000-0000-000000000001',
      email: 'customer@example.com',
      role: 'CUSTOMER',
      ...body,
    })
  }),

  http.get(`${API}/api/users/me/addresses`, () => HttpResponse.json(sorted())),

  http.post(`${API}/api/users/me/addresses`, async ({ request }) => {
    if (addresses.length >= 10) return problem(409, 'address-limit-reached', { limit: 10 })
    return HttpResponse.json(add((await request.json()) as AddressInput), { status: 201 })
  }),

  http.put(`${API}/api/users/me/addresses/:id`, async ({ params, request }) => {
    const address = addresses.find((a) => a.id === params.id)
    if (!address) return problem(404, 'address-not-found')
    Object.assign(address, (await request.json()) as AddressInput)
    return HttpResponse.json(address)
  }),

  http.put(`${API}/api/users/me/addresses/:id/default`, ({ params }) => {
    const address = addresses.find((a) => a.id === params.id)
    if (!address) return problem(404, 'address-not-found')
    addresses.forEach((a) => (a.isDefault = a.id === address.id))
    return HttpResponse.json(address)
  }),

  http.delete(`${API}/api/users/me/addresses/:id`, ({ params }) => {
    const address = addresses.find((a) => a.id === params.id)
    if (!address) return problem(404, 'address-not-found')
    addresses = addresses.filter((a) => a !== address)
    if (address.isDefault && addresses.length > 0) {
      const oldest = [...addresses].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]
      oldest.isDefault = true
    }
    return new HttpResponse(null, { status: 204 })
  }),
]
