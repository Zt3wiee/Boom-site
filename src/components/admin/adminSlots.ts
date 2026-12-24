import type { CollectionConfig, Field } from 'payload'

/** Back-to-dashboard link above a collection's list. */
export const listBackSlot = { beforeList: ['@/components/admin/BackLink#ListBack'] }

/** "← Back to X" at the top of a collection's edit screen. */
export const docBackField = (label: string, slug: string): Field => ({
  name: 'backToList',
  type: 'ui',
  admin: {
    components: {
      Field: { path: '@/components/admin/DocBack#DocBack', clientProps: { href: `/admin/collections/${slug}`, label: `Back to ${label}` } },
    },
  },
})

export type AdminComponents = NonNullable<NonNullable<CollectionConfig['admin']>['components']>
