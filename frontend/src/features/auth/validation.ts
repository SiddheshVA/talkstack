/** Client-side checks that mirror the backend rules (docs/API.md). The server stays the source of truth. */

export type FieldErrors<K extends string> = Partial<Record<K, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const validators = {
  name(value: string) {
    const trimmed = value.trim()
    if (!trimmed) return 'Enter your name'
    if (trimmed.length > 100) return 'Use 100 characters or fewer'
    return undefined
  },
  email(value: string) {
    if (!value.trim()) return 'Enter your email'
    if (!EMAIL.test(value.trim())) return 'Enter a valid email, like priya@example.com'
    return undefined
  },
  newPassword(value: string) {
    if (!value) return 'Choose a password'
    if (value.length < 8) return 'Use at least 8 characters'
    if (value.length > 72) return 'Use 72 characters or fewer'
    return undefined
  },
  password(value: string) {
    return value ? undefined : 'Enter your password'
  },
}

export function validate<K extends string>(
  values: Record<K, string>,
  rules: Record<K, (value: string) => string | undefined>,
): FieldErrors<K> {
  const errors: FieldErrors<K> = {}
  for (const key of Object.keys(rules) as K[]) {
    const message = rules[key](values[key])
    if (message) errors[key] = message
  }
  return errors
}
