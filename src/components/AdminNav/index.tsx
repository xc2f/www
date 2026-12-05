import { EntityType, groupNavItems } from '@payloadcms/ui/shared'
import type { ServerProps } from 'payload'
import React from 'react'

import { AdminNavClient } from './AdminNavClient'

const AdminNav: React.FC<ServerProps> = async ({
  i18n,
  payload,
  permissions,
  visibleEntities,
}) => {
  if (!payload?.config || !visibleEntities || !permissions) {
    return null
  }

  const { collections, globals } = payload.config

  const groups = groupNavItems(
    [
      ...collections
        .filter(({ slug }) => visibleEntities.collections.includes(slug))
        .map((collection) => ({
          type: EntityType.collection as const,
          entity: collection,
        })),
      ...globals
        .filter(({ slug }) => visibleEntities.globals.includes(slug))
        .map((global) => ({
          type: EntityType.global as const,
          entity: global,
        })),
    ],
    permissions,
    i18n,
  )

  return <AdminNavClient groups={groups} />
}

export default AdminNav
