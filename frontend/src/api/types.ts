/** Friendly names for the generated OpenAPI schemas (regenerate with `npm run api:types`). */
import type { components } from './schema'

type Schemas = components['schemas']

export type CefrLevel = Schemas['UserResponse']['currentLevel'] & string
export type User = Schemas['UserResponse']
export type AuthResponse = Schemas['AuthResponse']
export type RegisterRequest = Schemas['RegisterRequest']
export type LoginRequest = Schemas['LoginRequest']
export type DashboardSummary = Schemas['DashboardSummaryResponse']

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const satisfies readonly CefrLevel[]

export const LEVEL_NAMES: Record<CefrLevel, string> = {
  A1: 'Beginner',
  A2: 'Elementary',
  B1: 'Intermediate',
  B2: 'Upper intermediate',
  C1: 'Advanced',
  C2: 'Proficient',
}
