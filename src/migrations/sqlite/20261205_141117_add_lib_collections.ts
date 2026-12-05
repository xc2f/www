import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`lib_series_prerequisites\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_series_prerequisites_order_idx\` ON \`lib_series_prerequisites\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_prerequisites_parent_id_idx\` ON \`lib_series_prerequisites\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`lib_series_section_groups\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_series_section_groups_order_idx\` ON \`lib_series_section_groups\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_section_groups_parent_id_idx\` ON \`lib_series_section_groups\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`lib_series\` (
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`title\` text NOT NULL,
  	\`generate_slug\` integer DEFAULT true,
  	\`slug\` text NOT NULL,
  	\`domain\` text NOT NULL,
  	\`series_type\` text DEFAULT 'tutorial' NOT NULL,
  	\`status\` text DEFAULT 'ongoing' NOT NULL,
  	\`description\` text,
  	\`cover_image_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`cover_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`lib_series_slug_idx\` ON \`lib_series\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_domain_idx\` ON \`lib_series\` (\`domain\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_cover_image_idx\` ON \`lib_series\` (\`cover_image_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_updated_at_idx\` ON \`lib_series\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`lib_series_created_at_idx\` ON \`lib_series\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_blocks_bi_paragraph\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`zh\` text,
  	\`en\` text,
  	\`translator_note\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_bi_paragraph_order_idx\` ON \`lib_entries_blocks_bi_paragraph\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_bi_paragraph_parent_id_idx\` ON \`lib_entries_blocks_bi_paragraph\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_bi_paragraph_path_idx\` ON \`lib_entries_blocks_bi_paragraph\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_blocks_bi_heading\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`level\` text DEFAULT 'h2',
  	\`zh\` text,
  	\`en\` text,
  	\`anchor\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_bi_heading_order_idx\` ON \`lib_entries_blocks_bi_heading\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_bi_heading_parent_id_idx\` ON \`lib_entries_blocks_bi_heading\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_bi_heading_path_idx\` ON \`lib_entries_blocks_bi_heading\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_blocks_code_block\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`language\` text DEFAULT 'typescript',
  	\`filename\` text,
  	\`code\` text,
  	\`caption\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_code_block_order_idx\` ON \`lib_entries_blocks_code_block\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_code_block_parent_id_idx\` ON \`lib_entries_blocks_code_block\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_code_block_path_idx\` ON \`lib_entries_blocks_code_block\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_blocks_math_block\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`latex\` text,
  	\`caption\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_math_block_order_idx\` ON \`lib_entries_blocks_math_block\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_math_block_parent_id_idx\` ON \`lib_entries_blocks_math_block\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_math_block_path_idx\` ON \`lib_entries_blocks_math_block\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_blocks_callout\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`variant\` text DEFAULT 'note',
  	\`zh\` text,
  	\`en\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_callout_order_idx\` ON \`lib_entries_blocks_callout\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_callout_parent_id_idx\` ON \`lib_entries_blocks_callout\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_callout_path_idx\` ON \`lib_entries_blocks_callout\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_blocks_figure_block\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`image_id\` integer,
  	\`caption\` text,
  	\`alt\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_figure_block_order_idx\` ON \`lib_entries_blocks_figure_block\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_figure_block_parent_id_idx\` ON \`lib_entries_blocks_figure_block\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_figure_block_path_idx\` ON \`lib_entries_blocks_figure_block\` (\`_path\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_blocks_figure_block_image_idx\` ON \`lib_entries_blocks_figure_block\` (\`image_id\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_ai_summary_prerequisites\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_ai_summary_prerequisites_order_idx\` ON \`lib_entries_ai_summary_prerequisites\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_ai_summary_prerequisites_parent_id_idx\` ON \`lib_entries_ai_summary_prerequisites\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_ai_summary_key_takeaways\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`detail\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_ai_summary_key_takeaways_order_idx\` ON \`lib_entries_ai_summary_key_takeaways\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_ai_summary_key_takeaways_parent_id_idx\` ON \`lib_entries_ai_summary_key_takeaways\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries\` (
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`title\` text,
  	\`generate_slug\` integer DEFAULT true,
  	\`slug\` text,
  	\`domain\` text,
  	\`entry_type\` text DEFAULT 'article',
  	\`series_id\` integer,
  	\`section_group\` text,
  	\`chapter_order\` numeric DEFAULT 10,
  	\`published_at\` text,
  	\`source_meta_original_title\` text,
  	\`source_meta_author\` text,
  	\`source_meta_published_date\` text,
  	\`source_meta_source_url\` text,
  	\`source_meta_tech_version\` text,
  	\`source_meta_license\` text,
  	\`ai_summary_regenerate_flag\` integer DEFAULT false,
  	\`ai_summary_tldr\` text,
  	\`difficulty\` text DEFAULT 'intermediate',
  	\`reading_time\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`_status\` text DEFAULT 'draft',
  	FOREIGN KEY (\`series_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`lib_entries_slug_idx\` ON \`lib_entries\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_domain_idx\` ON \`lib_entries\` (\`domain\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_entry_type_idx\` ON \`lib_entries\` (\`entry_type\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_series_idx\` ON \`lib_entries\` (\`series_id\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_updated_at_idx\` ON \`lib_entries\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries_created_at_idx\` ON \`lib_entries\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`lib_entries__status_idx\` ON \`lib_entries\` (\`_status\`);`)
  await db.run(sql`CREATE TABLE \`lib_entries_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_entries_texts_order_parent\` ON \`lib_entries_texts\` (\`order\`,\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_blocks_bi_paragraph\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`zh\` text,
  	\`en\` text,
  	\`translator_note\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_bi_paragraph_order_idx\` ON \`_lib_entries_v_blocks_bi_paragraph\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_bi_paragraph_parent_id_idx\` ON \`_lib_entries_v_blocks_bi_paragraph\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_bi_paragraph_path_idx\` ON \`_lib_entries_v_blocks_bi_paragraph\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_blocks_bi_heading\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`level\` text DEFAULT 'h2',
  	\`zh\` text,
  	\`en\` text,
  	\`anchor\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_bi_heading_order_idx\` ON \`_lib_entries_v_blocks_bi_heading\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_bi_heading_parent_id_idx\` ON \`_lib_entries_v_blocks_bi_heading\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_bi_heading_path_idx\` ON \`_lib_entries_v_blocks_bi_heading\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_blocks_code_block\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`language\` text DEFAULT 'typescript',
  	\`filename\` text,
  	\`code\` text,
  	\`caption\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_code_block_order_idx\` ON \`_lib_entries_v_blocks_code_block\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_code_block_parent_id_idx\` ON \`_lib_entries_v_blocks_code_block\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_code_block_path_idx\` ON \`_lib_entries_v_blocks_code_block\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_blocks_math_block\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`latex\` text,
  	\`caption\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_math_block_order_idx\` ON \`_lib_entries_v_blocks_math_block\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_math_block_parent_id_idx\` ON \`_lib_entries_v_blocks_math_block\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_math_block_path_idx\` ON \`_lib_entries_v_blocks_math_block\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_blocks_callout\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`variant\` text DEFAULT 'note',
  	\`zh\` text,
  	\`en\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_callout_order_idx\` ON \`_lib_entries_v_blocks_callout\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_callout_parent_id_idx\` ON \`_lib_entries_v_blocks_callout\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_callout_path_idx\` ON \`_lib_entries_v_blocks_callout\` (\`_path\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_blocks_figure_block\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`image_id\` integer,
  	\`caption\` text,
  	\`alt\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_figure_block_order_idx\` ON \`_lib_entries_v_blocks_figure_block\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_figure_block_parent_id_idx\` ON \`_lib_entries_v_blocks_figure_block\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_figure_block_path_idx\` ON \`_lib_entries_v_blocks_figure_block\` (\`_path\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_blocks_figure_block_image_idx\` ON \`_lib_entries_v_blocks_figure_block\` (\`image_id\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_version_ai_summary_prerequisites\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`text\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_ai_summary_prerequisites_order_idx\` ON \`_lib_entries_v_version_ai_summary_prerequisites\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_ai_summary_prerequisites_parent_id_idx\` ON \`_lib_entries_v_version_ai_summary_prerequisites\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_version_ai_summary_key_takeaways\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`heading\` text,
  	\`detail\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_ai_summary_key_takeaways_order_idx\` ON \`_lib_entries_v_version_ai_summary_key_takeaways\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_ai_summary_key_takeaways_parent_id_idx\` ON \`_lib_entries_v_version_ai_summary_key_takeaways\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v\` (
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`parent_id\` integer,
  	\`version_title\` text,
  	\`version_generate_slug\` integer DEFAULT true,
  	\`version_slug\` text,
  	\`version_domain\` text,
  	\`version_entry_type\` text DEFAULT 'article',
  	\`version_series_id\` integer,
  	\`version_section_group\` text,
  	\`version_chapter_order\` numeric DEFAULT 10,
  	\`version_published_at\` text,
  	\`version_source_meta_original_title\` text,
  	\`version_source_meta_author\` text,
  	\`version_source_meta_published_date\` text,
  	\`version_source_meta_source_url\` text,
  	\`version_source_meta_tech_version\` text,
  	\`version_source_meta_license\` text,
  	\`version_ai_summary_regenerate_flag\` integer DEFAULT false,
  	\`version_ai_summary_tldr\` text,
  	\`version_difficulty\` text DEFAULT 'intermediate',
  	\`version_reading_time\` numeric DEFAULT 0,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`snapshot\` integer,
  	\`published_locale\` text,
  	\`latest\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`lib_entries\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_series_id\`) REFERENCES \`lib_series\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_parent_idx\` ON \`_lib_entries_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_version_slug_idx\` ON \`_lib_entries_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_version_domain_idx\` ON \`_lib_entries_v\` (\`version_domain\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_version_entry_type_idx\` ON \`_lib_entries_v\` (\`version_entry_type\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_version_series_idx\` ON \`_lib_entries_v\` (\`version_series_id\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_version_updated_at_idx\` ON \`_lib_entries_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_version_created_at_idx\` ON \`_lib_entries_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_version_version__status_idx\` ON \`_lib_entries_v\` (\`version__status\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_created_at_idx\` ON \`_lib_entries_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_updated_at_idx\` ON \`_lib_entries_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_snapshot_idx\` ON \`_lib_entries_v\` (\`snapshot\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_published_locale_idx\` ON \`_lib_entries_v\` (\`published_locale\`);`)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_latest_idx\` ON \`_lib_entries_v\` (\`latest\`);`)
  await db.run(sql`CREATE TABLE \`_lib_entries_v_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_lib_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_lib_entries_v_texts_order_parent\` ON \`_lib_entries_v_texts\` (\`order\`,\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`lib_glossary\` (
  	\`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  	\`en_term\` text NOT NULL,
  	\`domain\` text NOT NULL,
  	\`zh_term\` text NOT NULL,
  	\`keep_original\` integer DEFAULT false,
  	\`short_definition\` text,
  	\`term_key\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`lib_glossary_en_term_idx\` ON \`lib_glossary\` (\`en_term\`);`)
  await db.run(sql`CREATE INDEX \`lib_glossary_domain_idx\` ON \`lib_glossary\` (\`domain\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`lib_glossary_term_key_idx\` ON \`lib_glossary\` (\`term_key\`);`)
  await db.run(sql`CREATE INDEX \`lib_glossary_updated_at_idx\` ON \`lib_glossary\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`lib_glossary_created_at_idx\` ON \`lib_glossary\` (\`created_at\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`lib_series_id\` integer REFERENCES lib_series(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`lib_entries_id\` integer REFERENCES lib_entries(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`lib_glossary_id\` integer REFERENCES lib_glossary(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_lib_series_id_idx\` ON \`payload_locked_documents_rels\` (\`lib_series_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_lib_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`lib_entries_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_lib_glossary_id_idx\` ON \`payload_locked_documents_rels\` (\`lib_glossary_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`payload_locked_documents_rels_lib_series_id_idx\`;`)
  await db.run(sql`DROP INDEX \`payload_locked_documents_rels_lib_entries_id_idx\`;`)
  await db.run(sql`DROP INDEX \`payload_locked_documents_rels_lib_glossary_id_idx\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`lib_series_id\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`lib_entries_id\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`lib_glossary_id\`;`)
  await db.run(sql`DROP TABLE \`lib_series_prerequisites\`;`)
  await db.run(sql`DROP TABLE \`lib_series_section_groups\`;`)
  await db.run(sql`DROP TABLE \`lib_series\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_blocks_bi_paragraph\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_blocks_bi_heading\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_blocks_code_block\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_blocks_math_block\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_blocks_callout\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_blocks_figure_block\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_ai_summary_prerequisites\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_ai_summary_key_takeaways\`;`)
  await db.run(sql`DROP TABLE \`lib_entries\`;`)
  await db.run(sql`DROP TABLE \`lib_entries_texts\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_blocks_bi_paragraph\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_blocks_bi_heading\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_blocks_code_block\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_blocks_math_block\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_blocks_callout\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_blocks_figure_block\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_version_ai_summary_prerequisites\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_version_ai_summary_key_takeaways\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v\`;`)
  await db.run(sql`DROP TABLE \`_lib_entries_v_texts\`;`)
  await db.run(sql`DROP TABLE \`lib_glossary\`;`)
}
