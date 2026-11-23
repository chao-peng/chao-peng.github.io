import { createHash } from 'node:crypto';
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

function verifyPdf(file, expected) {
  const actual = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (actual !== expected) throw new Error(`Legacy PDF content changed: ${file}`);
}

export function copyLegacyPaperPdfs(bundle, records) {
  const directory = join(bundle, 'publication');
  for (const { source, sha256, aliases = [] } of records) {
    const file = join(directory, source);
    verifyPdf(file, sha256);
    for (const alias of aliases) {
      const destination = join(directory, alias);
      // The same file may already serve both spellings on case-insensitive volumes.
      if (existsSync(destination)) {
        verifyPdf(destination, sha256);
        continue;
      }
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(file, destination, constants.COPYFILE_EXCL);
    }
  }
}
