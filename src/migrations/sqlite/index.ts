import * as migration_20261024_143125_sqlite_initial from './20261024_143125_sqlite_initial';
import * as migration_20261024_175711_payload_3_92 from './20261024_175711_payload_3_92';
import * as migration_20261115_preserve_retired_video_topics from './20261115_preserve_retired_video_topics';
import * as migration_20261115_remove_feed_enabled from './20261115_remove_feed_enabled';
import * as migration_20261115_subscribe_private_feeds from './20261115_subscribe_private_feeds';
import * as migration_20261120_mail_delivery_plans from './20261120_mail_delivery_plans';
import * as migration_20261120_mail_delivery_recovery from './20261120_mail_delivery_recovery';
import * as migration_20261125_113425_add_moment_auto_translate from './20261125_113425_add_moment_auto_translate';
import * as migration_20261125_115600_add_moment_ai_translated from './20261125_115600_add_moment_ai_translated';
import * as migration_20261205_141117_add_lib_collections from './20261205_141117_add_lib_collections';
import * as migration_20261205_160000_lib_glossary_drafts from './20261205_160000_lib_glossary_drafts';
import * as migration_20261206_060953_add_lib_prerequisite_links from './20261206_060953_add_lib_prerequisite_links';

export const migrations = [
  {
    up: migration_20261024_143125_sqlite_initial.up,
    down: migration_20261024_143125_sqlite_initial.down,
    name: '20261024_143125_sqlite_initial',
  },
  {
    up: migration_20261024_175711_payload_3_92.up,
    down: migration_20261024_175711_payload_3_92.down,
    name: '20261024_175711_payload_3_92',
  },
  {
    up: migration_20261115_preserve_retired_video_topics.up,
    down: migration_20261115_preserve_retired_video_topics.down,
    name: '20261115_preserve_retired_video_topics',
  },
  {
    up: migration_20261115_remove_feed_enabled.up,
    down: migration_20261115_remove_feed_enabled.down,
    name: '20261115_remove_feed_enabled',
  },
  {
    up: migration_20261115_subscribe_private_feeds.up,
    down: migration_20261115_subscribe_private_feeds.down,
    name: '20261115_subscribe_private_feeds',
  },
  {
    up: migration_20261120_mail_delivery_plans.up,
    down: migration_20261120_mail_delivery_plans.down,
    name: '20261120_mail_delivery_plans',
  },
  {
    up: migration_20261120_mail_delivery_recovery.up,
    down: migration_20261120_mail_delivery_recovery.down,
    name: '20261120_mail_delivery_recovery',
  },
  {
    up: migration_20261125_113425_add_moment_auto_translate.up,
    down: migration_20261125_113425_add_moment_auto_translate.down,
    name: '20261125_113425_add_moment_auto_translate',
  },
  {
    up: migration_20261125_115600_add_moment_ai_translated.up,
    down: migration_20261125_115600_add_moment_ai_translated.down,
    name: '20261125_115600_add_moment_ai_translated',
  },
  {
    up: migration_20261205_141117_add_lib_collections.up,
    down: migration_20261205_141117_add_lib_collections.down,
    name: '20261205_141117_add_lib_collections',
  },
  {
    up: migration_20261205_160000_lib_glossary_drafts.up,
    down: migration_20261205_160000_lib_glossary_drafts.down,
    name: '20261205_160000_lib_glossary_drafts',
  },
  {
    up: migration_20261206_060953_add_lib_prerequisite_links.up,
    down: migration_20261206_060953_add_lib_prerequisite_links.down,
    name: '20261206_060953_add_lib_prerequisite_links'
  },
];
