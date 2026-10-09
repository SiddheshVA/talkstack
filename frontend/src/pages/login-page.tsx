import { Link, useLocation } from 'react-router'
import { Clock } from 'lucide-react'
import { authApi } from '@/api/endpoints'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/shared/field'
import { FormError } from '@/components/shared/form-error'
import { PasswordInput } from '@/components/shared/password-input'
import { useAuth, type LoginState } from '@/features/auth/auth-provider'
import { AuthLayout } from '@/features/auth/auth-layout'
import { useAuthForm } from '@/features/auth/use-auth-form'
import { validators } from '@/features/auth/validation'

export function LoginPage() {
  const { signIn } = useAuth()
  const state = (useLocation().state ?? {}) as LoginState

  const form = useAuthForm({
    initial: { email: '', password: '' },
    rules: { email: validators.email, password: validators.password },
    submit: async (values) => {
      const response = await authApi.login({ ...values, email: values.email.trim() })
      // GuestOnly then returns the user to state.from (or /app)
      signIn(response)
    },
  })

  return (
    <AuthLayout
      title="Welcome back"
      description="Log in to keep your streak going."
      footer={
        <>
          New to TalkStack?{' '}
          <Link
            to="/register"
            className="rounded-sm font-medium text-foreground underline underline-offset-4"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.onSubmit} className="flex flex-col gap-5">
        {form.formError ? (
          <FormError message={form.formError} />
        ) : (
          state.sessionExpired && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl bg-info-soft px-4 py-3 text-sm text-info"
            >
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Your session expired. Log in again and we’ll take you back to where you were.</span>
            </div>
          )
        )}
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
        <Field label="Password" error={form.errors.password}>
          {(control) => (
            <PasswordInput {...control} {...form.field('password')} autoComplete="current-password" />
          )}
        </Field>
        <Button type="submit" size="lg" loading={form.submitting} className="mt-1 w-full">
          Log in
        </Button>
      </form>
    </AuthLayout>
  )
}
