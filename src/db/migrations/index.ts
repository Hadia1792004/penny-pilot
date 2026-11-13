import type { Migration } from '../migrate';
import { migration001 } from './001_initial';

/** Every migration, in order (DATABASE_DESIGN.md §9). Append new ones; never edit or remove. */
export const MIGRATIONS: readonly Migration[] = [migration001];
