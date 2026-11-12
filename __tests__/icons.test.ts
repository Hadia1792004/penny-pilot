import Ionicons from '@expo/vector-icons/Ionicons';

/**
 * Every icon name written in the app exists in the installed Ionicons (FEATURES.md §3:
 * "Icon names are checked against the installed @expo/vector-icons version"). TypeScript already
 * rejects unknown names in props; this also covers names held in data and checks at run time.
 */

// The project has no Node type definitions (and adds none), so the few Node APIs used here are
// declared locally and loaded through Jest.
declare const __dirname: string;
const { readdirSync, readFileSync, statSync } = jest.requireActual<{
  readdirSync: (path: string) => string[];
  readFileSync: (path: string, encoding: 'utf8') => string;
  statSync: (path: string) => { isDirectory: () => boolean };
}>('fs');
const { join } = jest.requireActual<{ join: (...parts: string[]) => string }>('path');

const ROOT = join(__dirname, '..');
const SOURCE_DIRS = ['app', 'src'];

// icon="…", icon: '…', name="…" on <Icon>/<Ionicons>, and tabIcon('…', '…').
const PATTERNS = [
  /\bicon(?:=|:\s*)\{?['"]([a-z0-9-]+)['"]/g,
  /<(?:Icon|Ionicons)\b[^>]*?\bname=['"]([a-z0-9-]+)['"]/g,
  /\btabIcon\(\s*['"]([a-z0-9-]+)['"]\s*,\s*['"]([a-z0-9-]+)['"]/g,
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
  });
}

function iconNamesInSource(): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of SOURCE_DIRS.flatMap((dir) => sourceFiles(join(ROOT, dir)))) {
    const text = readFileSync(file, 'utf8');
    for (const pattern of PATTERNS) {
      for (const match of text.matchAll(pattern)) {
        for (const name of match.slice(1)) {
          if (name) found.set(name, file.slice(ROOT.length + 1));
        }
      }
    }
  }
  return found;
}

describe('icon names', () => {
  const used = iconNamesInSource();

  it('finds the icons used by the app', () => {
    // Tab icons, category icons and component icons.
    for (const name of ['home-outline', 'home', 'fast-food-outline', 'chevron-forward', 'close']) {
      expect(used.has(name)).toBe(true);
    }
  });

  it.each([...used.entries()])('%s (%s) exists in the installed Ionicons', (name) => {
    expect(Object.keys(Ionicons.glyphMap)).toContain(name);
  });
});
