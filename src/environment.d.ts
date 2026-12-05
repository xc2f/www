declare global {
  namespace NodeJS {
    interface ProcessEnv {
      PAYLOAD_SECRET: string
      MOMENT_PUBLISH_TOKEN: string
      DATABASE_URL: string
      NEXT_PUBLIC_SERVER_URL: string
      VERCEL_PROJECT_PRODUCTION_URL: string
      LIB_SITE_URL?: string
      REVALIDATE_WEBHOOK_URL?: string
      REVALIDATE_WEBHOOK_SECRET?: string
      LIB_AI_API_KEY?: string
      LIB_AI_BASE_URL?: string
      LIB_AI_MODEL?: string
      LIB_GITHUB_TOKEN?: string
    }
  }
}

// If this file has no import/export statements (i.e. is a script)
// convert it into a module by adding an empty export statement.
export {}
