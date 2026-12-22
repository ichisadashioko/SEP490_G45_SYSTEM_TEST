import type { Download } from '@playwright/test';

/** The content of a downloaded file. download.path() would fail with a remote browser: the file is on that computer. */
export async function downloadedBytes(download: Download): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const part of await download.createReadStream()) {
    parts.push(part as Buffer);
  }
  return Buffer.concat(parts);
}
