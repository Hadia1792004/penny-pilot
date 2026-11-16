import * as Sharing from 'expo-sharing';

import { shareTextFile, ShareUnavailableError } from './shareFile';

/**
 * Writing and sharing the export file (FR-SET-05, D-94). expo-file-system and expo-sharing are
 * native, so they are replaced by recording fakes here; the phone check is P7-05.
 */

const mockCalls: string[] = [];
const mockFolder = { exists: false };

jest.mock('expo-file-system', () => {
  class Directory {
    readonly uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}/${name}`;
    }
    get exists() {
      return mockFolder.exists;
    }
    delete() {
      mockCalls.push(`delete ${this.uri}`);
    }
    create() {
      mockCalls.push(`create ${this.uri}`);
    }
  }
  class File {
    readonly uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}/${name}`;
    }
    create() {
      mockCalls.push(`create ${this.uri}`);
    }
    async write(content: string) {
      mockCalls.push(`write ${this.uri} ${JSON.stringify(content)}`);
    }
  }
  return { Directory, File, Paths: { cache: { uri: 'file:///cache' } } };
});

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

const isAvailable = jest.mocked(Sharing.isAvailableAsync);
const share = jest.mocked(Sharing.shareAsync);

beforeEach(() => {
  mockCalls.length = 0;
  mockFolder.exists = false;
  isAvailable.mockResolvedValue(true);
  share.mockClear();
});

describe('shareTextFile', () => {
  it('writes the text to a file in the cache and opens the share sheet for it', async () => {
    const content = `${String.fromCharCode(0xfeff)}a,b\r\n`;
    await shareTextFile('export.csv', content, 'text/csv', 'Export transactions');

    expect(mockCalls).toEqual([
      'create file:///cache/exports',
      'create file:///cache/exports/export.csv',
      `write file:///cache/exports/export.csv ${JSON.stringify(content)}`,
    ]);
    expect(share).toHaveBeenCalledWith('file:///cache/exports/export.csv', {
      mimeType: 'text/csv',
      dialogTitle: 'Export transactions',
    });
  });

  it('removes earlier exports first, so they do not pile up in the cache', async () => {
    mockFolder.exists = true;

    await shareTextFile('export.csv', 'x', 'text/csv', 'Export transactions');

    expect(mockCalls.slice(0, 2)).toEqual([
      'delete file:///cache/exports',
      'create file:///cache/exports',
    ]);
  });

  it('writes nothing when the phone cannot share', async () => {
    isAvailable.mockResolvedValue(false);

    await expect(shareTextFile('export.csv', 'x', 'text/csv', 'Export')).rejects.toBeInstanceOf(
      ShareUnavailableError,
    );
    expect(mockCalls).toEqual([]);
    expect(share).not.toHaveBeenCalled();
  });
});
