import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** The phone cannot open a share sheet; nothing was written. */
export class ShareUnavailableError extends Error {
  constructor() {
    super('Sharing is not available on this device.');
    this.name = 'ShareUnavailableError';
  }
}

/** Folder in the app's cache for exported files (TECH_STACK_AND_LIBRARIES.md §3.2). */
const EXPORT_FOLDER = 'exports';

/**
 * Writes `content` (UTF-8) to `name` in the app's cache and opens the Android share sheet
 * (FR-SET-05). The folder is emptied first, so earlier exports do not pile up. The app sends
 * nothing itself: the user chooses where the file goes (NFR-08, D-94).
 */
export async function shareTextFile(
  name: string,
  content: string,
  mimeType: string,
  dialogTitle: string,
): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new ShareUnavailableError();
  const folder = new Directory(Paths.cache, EXPORT_FOLDER);
  if (folder.exists) folder.delete();
  folder.create();
  const file = new File(folder, name);
  file.create();
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}
