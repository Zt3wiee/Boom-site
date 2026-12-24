import type { CollectionConfig } from 'payload'

import { docBackField, listBackSlot } from '../components/admin/adminSlots'

import { adminOnlyNav, isSuperAdmin } from '../access/roles'

/** One tenant per domain: the door (boominno.com) and each of the three sites. */
export const Tenants: CollectionConfig = {
  slug: 'tenants',
  labels: { singular: 'Website', plural: 'Websites' },
  admin: {
    components: { ...listBackSlot }, defaultColumns: ['name', 'slug', 'domain'], useAsTitle: 'name', group: 'Administration', hidden: adminOnlyNav },
  access: {
    create: ({ req }) => isSuperAdmin(req.user),
    delete: ({ req }) => isSuperAdmin(req.user),
    // the multi-tenant plugin narrows read/update to the tenants a user belongs to
  },
  fields: [
    docBackField('Websites', 'tenants'),
    { name: 'name', type: 'text', required: true },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      admin: { description: 'Internal id, e.g. "door", "tw", "kh", "ai-kh".' },
    },
    {
      name: 'domain',
      type: 'text',
      required: true,
      unique: true,
      admin: { description: 'Host this tenant is served on, without protocol. e.g. tw.boominno.com' },
    },
    {
      name: 'siteLocales',
      type: 'select',
      hasMany: true,
      options: [
        { label: '繁中 (zh)', value: 'zh' },
        { label: 'English (en)', value: 'en' },
        { label: 'ខ្មែរ (km)', value: 'km' },
        { label: '简中 (zh-hans)', value: 'zh-hans' },
      ],
      defaultValue: ['en'],
      admin: { description: 'Languages this site publishes in.' },
    },
  ],
}
