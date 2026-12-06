import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`lib_series_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`lib_entries_id\` integer,
  	\`lib_series_id\` integer,
  	\`lib_glossary_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_entries_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_series_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_glossary_id\`) REFERENCES \`lib_glossary\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_series_rels_order_idx\` ON \`lib_series_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_rels_parent_idx\` ON \`lib_series_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_rels_path_idx\` ON \`lib_series_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_rels_lib_entries_id_idx\` ON \`lib_series_rels\` (\`lib_entries_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_rels_lib_series_id_idx\` ON \`lib_series_rels\` (\`lib_series_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_rels_lib_glossary_id_idx\` ON \`lib_series_rels\` (\`lib_glossary_id\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`lib_entries_id\` integer,
  	\`lib_series_id\` integer,
  	\`lib_glossary_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_entries_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_series_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_glossary_id\`) REFERENCES \`lib_glossary\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_rels_order_idx\` ON \`lib_entries_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_rels_parent_idx\` ON \`lib_entries_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_rels_path_idx\` ON \`lib_entries_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_rels_lib_entries_id_idx\` ON \`lib_entries_rels\` (\`lib_entries_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_rels_lib_series_id_idx\` ON \`lib_entries_rels\` (\`lib_series_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_rels_lib_glossary_id_idx\` ON \`lib_entries_rels\` (\`lib_glossary_id\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`lib_entries_id\` integer,
  	\`lib_series_id\` integer,
  	\`lib_glossary_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_entries_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_series_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`lib_glossary_id\`) REFERENCES \`lib_glossary\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_rels_order_idx\` ON \`_lib_entries_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_rels_parent_idx\` ON \`_lib_entries_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_rels_path_idx\` ON \`_lib_entries_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_rels_lib_entries_id_idx\` ON \`_lib_entries_v_rels\` (\`lib_entries_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_rels_lib_series_id_idx\` ON \`_lib_entries_v_rels\` (\`lib_series_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_rels_lib_glossary_id_idx\` ON \`_lib_entries_v_rels\` (\`lib_glossary_id\`);`)
  await db.run(sql`ALTER TABLE \`lib_series_prerequisites\` ADD \`link_type\` text DEFAULT 'none';`)
  await db.run(sql`ALTER TABLE \`lib_series_prerequisites\` ADD \`url\` text;`)
  await db.run(sql`ALTER TABLE \`lib_series_prerequisites\` ADD \`new_tab\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`lib_entries_ai_summary_prerequisites\` ADD \`link_type\` text DEFAULT 'none';`)
  await db.run(sql`ALTER TABLE \`lib_entries_ai_summary_prerequisites\` ADD \`url\` text;`)
  await db.run(sql`ALTER TABLE \`lib_entries_ai_summary_prerequisites\` ADD \`new_tab\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`_lib_entries_v_version_ai_summary_prerequisites\` ADD \`link_type\` text DEFAULT 'none';`)
  await db.run(sql`ALTER TABLE \`_lib_entries_v_version_ai_summary_prerequisites\` ADD \`url\` text;`)
  await db.run(sql`ALTER TABLE \`_lib_entries_v_version_ai_summary_prerequisites\` ADD \`new_tab\` integer DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`lib_series_rels\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_rels\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_rels\`;`)
  await db.run(sql`ALTER TABLE \`lib_series_prerequisites\` DROP COLUMN \`link_type\`;`)
  await db.run(sql`ALTER TABLE \`lib_series_prerequisites\` DROP COLUMN \`url\`;`)
  await db.run(sql`ALTER TABLE \`lib_series_prerequisites\` DROP COLUMN \`new_tab\`;`)
  await db.run(sql`ALTER TABLE \`lib_entries_ai_summary_prerequisites\` DROP COLUMN \`link_type\`;`)
  await db.run(sql`ALTER TABLE \`lib_entries_ai_summary_prerequisites\` DROP COLUMN \`url\`;`)
  await db.run(sql`ALTER TABLE \`lib_entries_ai_summary_prerequisites\` DROP COLUMN \`new_tab\`;`)
  await db.run(sql`ALTER TABLE \`_lib_entries_v_version_ai_summary_prerequisites\` DROP COLUMN \`link_type\`;`)
  await db.run(sql`ALTER TABLE \`_lib_entries_v_version_ai_summary_prerequisites\` DROP COLUMN \`url\`;`)
  await db.run(sql`ALTER TABLE \`_lib_entries_v_version_ai_summary_prerequisites\` DROP COLUMN \`new_tab\`;`)
}
