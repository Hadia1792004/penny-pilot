import type { Migration } from '../migrate';
import { migration001 } from './001_initial';
import { migration002 } from './002_sync_groundwork';
import { migration003 } from './003_cloud_sync';

/** Every migration, in order (DATABASE_DESIGN.md §9). Append new ones; never edit or remove. */
export const MIGRATIONS: readonly Migration[] = [migration001, migration002, migration003];
