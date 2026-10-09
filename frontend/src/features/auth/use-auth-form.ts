import { useState, type ChangeEvent, type FormEvent } from 'react'
import { ApiError } from '@/api/client'
import { validate, type FieldErrors } from './validation'

interface Options<K extends string> {
  initial: Record<K, string>
  rules: Record<K, (value: string) => string | undefined>
  submit: (values: Record<K, string>) => Promise<void>
  /** Turns a non-field API error into a field error (e.g. 409 "email taken" -> email). */
  mapError?: (error: ApiError) => FieldErrors<K> | null
}

/**
 * Form state with inline validation: a field is checked when it loses focus, and on every change after that
 * (or after the first submit). Server field errors land on the matching field and clear when it changes.
 */
export function useAuthForm<K extends string>({ initial, rules, submit, mapError }: Options<K>) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<FieldErrors<K>>({})
  const [touched, setTouched] = useState<Partial<Record<K, boolean>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const checkField = (name: K, value: string) => {
    setErrors((current) => ({ ...current, [name]: rules[name](value) }))
  }

  const field = (name: K) => ({
    name,
    value: values[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value
      setValues((current) => ({ ...current, [name]: value }))
      setFormError(null)
      if (touched[name]) checkField(name, value)
      else if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
    },
    onBlur: () => {
      // Don't flag an empty field the user only tabbed through
      if (!values[name] && !touched[name]) return
      setTouched((current) => ({ ...current, [name]: true }))
      checkField(name, values[name])
    },
  })

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget // currentTarget is null after the await
    const found = validate(values, rules)
    setTouched(Object.fromEntries(Object.keys(rules).map((key) => [key, true])) as Record<K, boolean>)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      focusFirstInvalid(form)
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      await submit(values)
    } catch (error) {
      if (!(error instanceof ApiError)) {
        setFormError('Something went wrong. Please try again.')
        return
      }
      const mapped = mapError?.(error)
      if (error.hasFieldErrors || mapped) {
        setErrors({ ...(error.fieldErrors as FieldErrors<K>), ...mapped })
        queueMicrotask(() => focusFirstInvalid(form))
      } else {
        setFormError(error.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return { values, errors, formError, submitting, field, onSubmit }
}

function focusFirstInvalid(form: HTMLFormElement) {
  requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
}
