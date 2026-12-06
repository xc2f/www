'use client'

import { getTranslation } from '@payloadcms/translations'
import {
  Hamburger,
  Link,
  Logout,
  NavGroup,
  useConfig,
  useNav,
  useTranslation,
} from '@payloadcms/ui'
import { EntityType, type NavGroupType } from '@payloadcms/ui/shared'
import { usePathname } from 'next/navigation'
import { formatAdminURL } from 'payload/shared'
import React from 'react'

import { LIB_ADMIN_GROUP } from '@/collections/Lib/constants'

const baseClass = 'nav'

export const AdminNavClient: React.FC<{ groups: NavGroupType[] }> = ({ groups }) => {
  const pathname = usePathname()
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const { navOpen, navRef, setNavOpen, shouldAnimate } = useNav()

  const adminRoute = config.routes.admin
  const libImportHref = formatAdminURL({ adminRoute, path: '/lib-import' })
  const isLibImportActive = pathname.startsWith(libImportHref)

  return (
    <aside
      className={[
        baseClass,
        navOpen && `${baseClass}--nav-open`,
        shouldAnimate && `${baseClass}--nav-animate`,
        `${baseClass}--nav-hydrated`,
      ]
        .filter(Boolean)
        .join(' ')}
      inert={!navOpen ? true : undefined}
    >
      <div className={`${baseClass}__scroll`} ref={navRef}>
        <nav className={`${baseClass}__wrap`}>
          {groups.map(({ entities, label }, key) => (
            <NavGroup key={key} label={label}>
              {label === LIB_ADMIN_GROUP && (
                <Link
                  className={[`${baseClass}__link`, isLibImportActive && 'active']
                    .filter(Boolean)
                    .join(' ')}
                  href={libImportHref}
                  id="nav-lib-import"
                  prefetch={false}
                >
                  {isLibImportActive && <div className={`${baseClass}__link-indicator`} />}
                  <span className={`${baseClass}__link-label`}>自动化导入</span>
                </Link>
              )}

              {entities.map(({ label: entityLabel, slug, type }, i) => {
                const href =
                  type === EntityType.collection
                    ? formatAdminURL({ adminRoute, path: `/collections/${slug}` })
                    : formatAdminURL({ adminRoute, path: `/globals/${slug}` })

                const id = type === EntityType.collection ? `nav-${slug}` : `nav-global-${slug}`
                const active = pathname.startsWith(href) && ['/', undefined].includes(pathname[href.length])
                const translatedLabel = getTranslation(entityLabel, i18n)

                return (
                  <Link
                    className={[`${baseClass}__link`, active && 'active'].filter(Boolean).join(' ')}
                    href={href}
                    id={id}
                    key={`${slug}-${i}`}
                    prefetch={false}
                  >
                    {active && <div className={`${baseClass}__link-indicator`} />}
                    <span className={`${baseClass}__link-label`}>{translatedLabel}</span>
                  </Link>
                )
              })}
            </NavGroup>
          ))}

          <div className={`${baseClass}__controls`}>
            <Logout />
          </div>
        </nav>
      </div>

      <div className={`${baseClass}__header`}>
        <div className={`${baseClass}__header-content`}>
          <button
            aria-label={navOpen ? 'Close navigation' : 'Open navigation'}
            className={`${baseClass}__mobile-close`}
            onClick={() => setNavOpen(!navOpen)}
            type="button"
          >
            <Hamburger isActive={navOpen} />
          </button>
        </div>
      </div>
    </aside>
  )
}
