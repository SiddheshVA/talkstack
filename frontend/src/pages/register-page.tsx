import { Link } from 'react-router'
import { authApi } from '@/api/endpoints'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/shared/field'
import { FormError } from '@/components/shared/form-error'
import { PasswordInput } from '@/components/shared/password-input'
import { useAuth } from '@/features/auth/auth-provider'
import { AuthLayout } from '@/features/auth/auth-layout'
import { useAuthForm } from '@/features/auth/use-auth-form'
import { validators } from '@/features/auth/validation'

export function RegisterPage() {
  const { signIn } = useAuth()

  const form = useAuthForm({
    initial: { name: '', email: '', password: '' },
    rules: { name: validators.name, email: validators.email, password: validators.newPassword },
    submit: async (values) => {
      const response = await authApi.register({
        ...values,
        name: values.name.trim(),
        email: values.email.trim(),
      })
      // GuestOnly redirects to /app; a new account has no level, so the app guard sends it to the level test
      signIn(response)
    },
    mapError: (error) =>
      error.status === 409 ? { email: 'An account with this email already exists. Log in instead?' } : null,
  })

  return (
    <AuthLayout
      title="Start speaking with confidence"
      description="Create your free account. A five-question level test finds your starting point."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="rounded-sm font-medium text-foreground underline underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.onSubmit} className="flex flex-col gap-5">
        {form.formError && <FormError message={form.formError} />}
        <Field label="Name" error={form.errors.name}>
          {(control) => (
            <Input {...control} {...form.field('name')} autoComplete="name" placeholder="Priya Sharma" />
          )}
        </Field>
        <Field label="Email" error={form.errors.email}>
          {(control) => (
            <Input
              {...control}
              {...form.field('email')}
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
            />
          )}
        </Field>
        <Field label="Password" error={form.errors.password} hint="At least 8 characters.">
          {(control) => (
            <PasswordInput {...control} {...form.field('password')} autoComplete="new-password" />
          )}
        </Field>
        <Button type="submit" size="lg" loading={form.submitting} className="mt-1 w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
