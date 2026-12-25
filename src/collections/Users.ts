import { APIError, type CollectionConfig } from 'payload'

import { docBackField, listBackSlot } from '../components/admin/adminSlots'

import { adminOnlyNav, isSuperAdmin } from '../access/roles'
import { domainForHost, hostFromHeaders } from '../lib/hostDomain'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    components: { ...listBackSlot }, defaultColumns: ['email', 'roles', 'tenants', 'updatedAt'], useAsTitle: 'email', group: 'Administration', hidden: adminOnlyNav },
  // Stay logged in for 7 days (in seconds). Payload's own default is 2 hours.
  auth: { tokenExpiration: 7 * 24 * 60 * 60 },
  hooks: {
    /** An account may only log in on the domain of a site it belongs to (super-admins: any domain).
        e.g. a Taiwan editor is refused on kh.boominno.com/admin. */
    beforeLogin: [
      async ({ req, user }) => {
        if (isSuperAdmin(user)) return user
        const host = hostFromHeaders(req.headers)
        const { docs } = await req.payload.find({
          collection: 'tenants',
          where: { domain: { equals: domainForHost(host) } },
          limit: 1,
          depth: 0,
          req,
        })
        const site = docs[0]
        const ids = ((user as { tenants?: { tenant?: unknown }[] }).tenants ?? []).map((t) =>
          typeof t.tenant === 'object' && t.tenant ? (t.tenant as { id: number | string }).id : t.tenant,
        )
        if (!site || !ids.includes(site.id)) {
          throw new APIError('This account does not have access to this website. Please log in on the address of your own site.', 403, undefined, true)
        }
        return user
      },
    ],
  },
  fields: [
    docBackField('Users', 'users'),
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      required: true,
      saveToJWT: true,
      defaultValue: ['user'],
      options: [
        { label: 'Super admin (all sites)', value: 'super-admin' },
        { label: 'User (only sites listed below)', value: 'user' },
      ],
      access: {
        create: ({ req }) => isSuperAdmin(req.user),
        update: ({ req }) => isSuperAdmin(req.user),
      },
    },
    // `tenants` (which sites a user may edit) is added by the multi-tenant plugin
  ],
}
