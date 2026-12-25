import { postgresAdapter } from '@payloadcms/db-postgres'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { isSuperAdmin } from './access/roles'
import { Door } from './collections/Door'
import { Media } from './collections/Media'
import { PageDrafts, PageHistory } from './collections/PageDrafts'
import { SiteImages } from './collections/SiteImages'
import { SiteStrings } from './collections/SiteStrings'
import { SiteText } from './collections/SiteText'
import { Tools } from './collections/Tools'
import { Work } from './collections/Work'
import { Tenants } from './collections/Tenants'
import { Users } from './collections/Users'
import { pageEditorEndpoint } from './lib/pageEditor'
import type { Config } from './payload-types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: { titleSuffix: ' — BOOM CMS', icons: [{ rel: 'icon', type: 'image/svg+xml', url: '/boom-admin-icon.svg' }] },
    components: {
      beforeNavLinks: ['@/components/admin/HomeLink#HomeLink', '@/components/admin/PagesNav#PagesNav'],
      graphics: { Icon: '@/components/admin/BoomMark#AdminIcon', Logo: '@/components/admin/BoomMark#AdminLogo' },
      views: {
        dashboard: { Component: '@/components/admin/Dashboard#default' },
        pageText: { Component: '@/components/admin/PageTextView#default', path: '/page-text/:page', exact: true },
      },
    },
  },
  // Order here is the order in the admin menu: the owner's everyday items first, administration after.
  collections: [SiteStrings, Work, Media, SiteImages, Tools, Users, Tenants, Door, SiteText, PageDrafts, PageHistory],
  endpoints: [pageEditorEndpoint],
  editor: lexicalEditor(),
  // Languages used across the four sites. Each tenant lists which ones it publishes.
  localization: {
    defaultLocale: 'en',
    fallback: true,
    locales: [
      { label: 'English', code: 'en' },
      { label: '繁體中文', code: 'zh' },
      { label: '简体中文', code: 'zh-hans' },
      { label: 'ខ្មែរ', code: 'km' },
    ],
  },
  i18n: {
    translations: {
      en: {
        general: { locale: 'Language' },
      },
    },
  },
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
    // Owners add their own services, so a project's services are stored as plain text instead of a fixed list.
    beforeSchemaInit: [
      ({ adapter, schema }) => {
        adapter.rawTables.work_sub.columns.value = { name: 'value', type: 'varchar' }
        return schema
      },
    ],
  }),
  sharp,
  plugins: [
    multiTenantPlugin<Config>({
      tenantsSlug: Tenants.slug,
      i18n: { translations: { en: { 'nav-tenantSelector-label': 'Editing website' } } },
      collections: {
        media: {},
        door: { isGlobal: true },
        'site-text': { isGlobal: true },
        'site-strings': {},
        'site-images': { isGlobal: true },
        work: {},
        tools: {},
        'page-drafts': {},
        'page-history': {},
      },
      userHasAccessToAllTenants: (user) => isSuperAdmin(user),
      tenantsArrayField: { includeDefaultField: true },
    }),
  ],
})
