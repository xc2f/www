import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import type { AdminViewServerProps } from 'payload'

import { isAdminOrEditorUser, type UserWithRoles } from '@/access/roles'

import LibImportClient from './LibImportClient'

const LibImportView = async ({ initPageResult, params, searchParams }: AdminViewServerProps) => {
  const {
    req: { payload, user },
  } = initPageResult

  if (!user || !isAdminOrEditorUser(user as UserWithRoles)) {
    return <p>You must be logged in as an admin or editor to view this page.</p>
  }

  const seriesResult = await payload.find({
    collection: 'lib-series',
    limit: 100,
    depth: 0,
    sort: 'title',
  })

  const seriesOptions = seriesResult.docs.map((item) => ({
    id: item.id,
    title: item.title,
    domain: item.domain,
    sectionGroups: (item.sectionGroups ?? []).map((g) => g.title),
  }))

  return (
    <DefaultTemplate
      i18n={initPageResult.req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={initPageResult.visibleEntities}
    >
      <Gutter>
        <LibImportClient seriesOptions={seriesOptions} />
      </Gutter>
    </DefaultTemplate>
  )
}

export default LibImportView
