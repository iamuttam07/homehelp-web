import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, call } from '../api/client'
import type { components } from '../api/schema'

export type Address = components['schemas']['AddressResponse']
export type AddressInput = components['schemas']['AddressRequest']

/** The backend allows this many addresses per user. */
export const MAX_ADDRESSES = 10

const ADDRESSES = ['account', 'addresses'] as const

/** My addresses, default first. */
export function useAddresses() {
  return useQuery({
    queryKey: ADDRESSES,
    queryFn: () => call(api.GET('/api/users/me/addresses')),
  })
}

/** Add, edit, delete, and make-default, each refreshing the list afterwards. */
export function useAddressMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ADDRESSES })

  return {
    create: useMutation({
      mutationFn: (body: AddressInput) => call(api.POST('/api/users/me/addresses', { body })),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: AddressInput }) =>
        call(api.PUT('/api/users/me/addresses/{id}', { params: { path: { id } }, body })),
      onSuccess: refresh,
    }),
    makeDefault: useMutation({
      mutationFn: (id: string) =>
        call(api.PUT('/api/users/me/addresses/{id}/default', { params: { path: { id } } })),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) =>
        call(api.DELETE('/api/users/me/addresses/{id}', { params: { path: { id } } })),
      onSuccess: refresh,
    }),
  }
}
