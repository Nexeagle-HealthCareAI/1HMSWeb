/**
 * Switch for the new three-step registration. Off unless `VITE_NEW_ONBOARDING=true`, so every build keeps today's
 * registration until all three steps are ready. To try it locally, put the line in `.env.development.local`.
 */
export const isNewOnboardingEnabled = (): boolean => import.meta.env.VITE_NEW_ONBOARDING === 'true';
