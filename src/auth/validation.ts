/**
 * The same rules the API checks on registration and login, so most mistakes are shown
 * before submitting. The server still has the final say.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^\+[1-9]\d{7,14}$/

export const rules = {
  email: (value: string) =>
    !value.trim() ? 'Enter your email' : EMAIL.test(value.trim()) ? null : 'Enter a valid email',

  loginPassword: (value: string) => (value ? null : 'Enter your password'),

  newPassword: (value: string) => {
    if (value.length < 8) return 'Use at least 8 characters'
    if (new TextEncoder().encode(value).length > 72) return 'Use at most 72 characters'
    return null
  },

  fullName: (value: string) =>
    !value.trim()
      ? 'Enter your name'
      : value.trim().length > 100
        ? 'Use at most 100 characters'
        : null,

  phone: (value: string) =>
    !value.trim() || PHONE.test(value.trim())
      ? null
      : 'Use international format, e.g. +447700900123',
}
