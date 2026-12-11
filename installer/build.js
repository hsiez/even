import { copyFile, mkdir } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);
await mkdir(output, { recursive: true });
await copyFile(new URL('./cli.js', import.meta.url), new URL('cli.js', output));
await copyFile(new URL('../src/eve-project.js', import.meta.url), new URL('eve-project.js', output));
await copyFile(new URL('../scripts/compatibility-index.js', import.meta.url), new URL('compatibility-index.js', output));
await copyFile(new URL('../LICENSE', import.meta.url), new URL('LICENSE', output));
