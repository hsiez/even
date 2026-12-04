import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';

export async function configureReader(adapter, {
  disable = false,
  input = process.stdin,
  output = process.stdout,
  ask,
} = {}) {
  const require = createRequire(join(adapter.project, 'package.json'));
  let specifier;
  try {
    specifier = require.resolve('eve/experimental/trace-reader');
  } catch (error) {
    if (!['ERR_PACKAGE_PATH_NOT_EXPORTED', 'MODULE_NOT_FOUND'].includes(error.code)) throw error;
  }
  const capability = specifier && await import(pathToFileURL(specifier).href);
  if (typeof capability?.setTraceReaderEnabled !== 'function') {
    throw new Error('Eve ' + adapter.version + ' does not expose a TUI command hook. /eve-reader stays disabled. Use even reader from your shell.');
  }

  if (!disable) {
    if (!input.isTTY || !output.isTTY) return '/eve-reader setup requires an interactive terminal.';
    const prompt = 'Enable /eve-reader in the Eve terminal for this project? [y/N] ';
    let answer;
    if (ask) answer = await ask(prompt);
    else {
      const readline = createInterface({ input, output });
      try {
        answer = await readline.question(prompt);
      } finally {
        readline.close();
      }
    }
    if (!/^y(?:es)?$/i.test(answer.trim())) return '/eve-reader setup skipped.';
  }

  await capability.setTraceReaderEnabled(adapter.project, !disable);
  return disable ? '/eve-reader disabled for this project.' : '/eve-reader enabled. Restart eve dev to use it.';
}
