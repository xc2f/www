import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`ALTER TABLE \`lib_glossary\` ADD \`source_entry_id\` integer REFERENCES lib_entries(id);`,
  )
  await db.run(sql`ALTER TABLE \`lib_glossary\` ADD \`_status\` text DEFAULT 'published';`)
  await db.run(
    sql`CREATE INDEX \`lib_glossary_source_entry_idx\` ON \`lib_glossary\` (\`source_entry_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`lib_glossary__status_idx\` ON \`lib_glossary\` (\`_status\`);`)

  await db.run(sql`CREATE TABLE \`_lib_glossary_v\` (
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`parent_id\` integer,
  	\`version_en_term\` text,
  	\`version_domain\` text,
  	\`version_zh_term\` text,
  	\`version_keep_original\` integer DEFAULT false,
  	\`version_short_definition\` text,
  	\`version_source_entry_id\` integer,
  	\`version_term_key\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`snapshot\` integer,
  	\`published_locale\` text,
  	\`latest\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`lib_glossary\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_source_entry_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE set null
  );`)
  await db.run(sql`CREATE INDEX \`_lib_glossary_v_parent_idx\` ON \`_lib_glossary_v\` (\`parent_id\`);`)
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_version_version_en_term_idx\` ON \`_lib_glossary_v\` (\`version_en_term\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_version_version_domain_idx\` ON \`_lib_glossary_v\` (\`version_domain\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_version_version_source_entry_idx\` ON \`_lib_glossary_v\` (\`version_source_entry_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_version_version_term_key_idx\` ON \`_lib_glossary_v\` (\`version_term_key\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_version_version_updated_at_idx\` ON \`_lib_glossary_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_version_version_created_at_idx\` ON \`_lib_glossary_v\` (\`version_created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_version_version__status_idx\` ON \`_lib_glossary_v\` (\`version__status\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_created_at_idx\` ON \`_lib_glossary_v\` (\`created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_updated_at_idx\` ON \`_lib_glossary_v\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_snapshot_idx\` ON \`_lib_glossary_v\` (\`snapshot\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_published_locale_idx\` ON \`_lib_glossary_v\` (\`published_locale\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lib_glossary_v_latest_idx\` ON \`_lib_glossary_v\` (\`latest\`);`,
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`_lib_glossary_v\`;`)
  await db.run(sql`DROP INDEX \`lib_glossary_source_entry_idx\`;`)
  await db.run(sql`DROP INDEX \`lib_glossary__status_idx\`;`)
  await db.run(sql`ALTER TABLE \`lib_glossary\` DROP COLUMN \`source_entry_id\`;`)
  await db.run(sql`ALTER TABLE \`lib_glossary\` DROP COLUMN \`_status\`;`)
}
