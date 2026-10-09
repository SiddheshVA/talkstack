import { request } from './client'
import type { AuthResponse, DashboardSummary, LoginRequest, RegisterRequest, User } from './types'

export const authApi = {
  register: (body: RegisterRequest) =>
    request<AuthResponse>('/api/auth/register', { method: 'POST', body, auth: false }),
  login: (body: LoginRequest) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body, auth: false }),
}

export const userApi = {
  me: (signal?: AbortSignal) => request<User>('/api/users/me', signal ? { signal } : {}),
}

export const dashboardApi = {
  summary: (signal?: AbortSignal) =>
    request<DashboardSummary>('/api/dashboard/summary', signal ? { signal } : {}),
}
