// SPDX-License-Identifier: Apache-2.0
import { closeSync, constants, fstatSync, openSync } from 'node:fs';

// Termux Node can report ctime as birthtime. Adding even one child then
// changes the apparent birthtime of the same directory. Hold the original
// inode open so it cannot be recycled between upstream's path checks.
const held = new WeakSet();
const substituted = stat => stat.birthtimeNs === stat.ctimeNs;

export function pin(path, stat) {
  if (process.platform !== 'android' || !substituted(stat)) return;
  const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    const actual = fstatSync(fd, { bigint: true });
    if (!actual.isDirectory() || !actual.ino || actual.dev !== stat.dev ||
        actual.ino !== stat.ino || actual.ctimeNs !== stat.ctimeNs) {
      throw new Error('Backup directory changed');
    }
    held.add(stat);
  } catch (error) {
    closeSync(fd);
    throw error;
  }
  return () => {
    held.delete(stat);
    closeSync(fd);
  };
}

// Called only after matching device and inode. Never relax a file check.
export function pinnedDirectory(before, after) {
  return held.has(before) && after.isDirectory() && substituted(after);
}

export class Directories extends Map {
  #releases = [];
  set(path, stat) {
    const release = pin(path, stat);
    if (release) this.#releases.push(release);
    return super.set(path, stat);
  }
  close() {
    for (const release of this.#releases.splice(0)) release();
  }
}

// The new repository marker was just linked and its temporary name removed.
// Refresh the ctime surrogate from the still-open writer, never from the path.
export async function publishedMarker(handle, staged) {
  if (process.platform !== 'android' || !substituted(staged)) return staged;
  const current = await handle.stat({ bigint: true });
  if (current.dev !== staged.dev || current.ino !== staged.ino ||
      current.mtimeNs !== staged.mtimeNs || current.size !== staged.size ||
      current.nlink !== 1n) throw new Error('Backup repository changed');
  return current;
}
