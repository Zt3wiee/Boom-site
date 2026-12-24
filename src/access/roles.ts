import type { User } from '@/payload-types'

export const isSuperAdmin = (user?: Partial<User> | null): boolean =>
  Boolean(user?.roles?.includes('super-admin'))

/** Menu only (not access): the Administration group is shown to super-admins. */
export const adminOnlyNav = ({ user }: { user?: unknown }): boolean => !isSuperAdmin(user as Partial<User> | null)

/** Menu only (not access): an account with no website assigned sees just the Home page and its explanation. */
export const noSiteNav = ({ user }: { user?: unknown }): boolean => {
  const u = user as (Partial<User> & { tenants?: unknown[] }) | null | undefined
  return !isSuperAdmin(u) && !(u?.tenants?.length)
}

export const superAdminOnly = ({ req }: { req: { user?: unknown } }): boolean => isSuperAdmin(req.user as Partial<User> | null)
