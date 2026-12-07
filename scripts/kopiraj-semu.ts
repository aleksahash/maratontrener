import { copyFileSync } from 'node:fs';

copyFileSync(
  new URL('../server/schema.sql', import.meta.url),
  new URL('../dist/server/schema.sql', import.meta.url),
);
