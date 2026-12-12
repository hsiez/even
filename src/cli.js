#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { loadEve } from './eve-adapter.js';
import { startServer } from './server.js';
import { openBrowser } from './open-browser.js';
import { launchReader, readerRegistry, stopReader } from './reader-launch.js';
import { configureReader } from './reader-setup.js';

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      project: { type: 'string', default: process.cwd() },
      port: { type: 'string', default: '0' },
      'eve-headers': { type: 'string' },
      session: { type: 'string' },
      agent: { type: 'string' },
      stop: { type: 'boolean' },
      disable: { type: 'boolean' },
      'no-open': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, prefix, ...extra] = positionals;
  if (extra.length || (command && !['reader', 'setup'].includes(command)) || (command === 'setup' && prefix)) {
    throw new Error('Unknown command or unexpected argument. Run even --help.');
  }
  if (values.disable && command !== 'setup') throw new Error('Use --disable with even setup.');
  if (values.help) {
    console.log('Usage: even [--project PATH] [--port PORT] [--eve-headers JSON_FILE] [--no-open]\nStarts the local workbench and opens it in your browser.\n\nReader: even reader [TRACE_PREFIX] [--project PATH] [--session ID] [--agent ID] [--no-open]\nStop a reader-started server: even reader --stop [--project PATH]\nOpt into the Eve TUI integration: even setup [--project PATH] [--disable]');
  } else if (command === 'reader') {
    if (values.port !== '0' || values['eve-headers']) {
      throw new Error('Start the workbench separately to set a port or Eve headers.');
    }
    if (values.stop) {
      if (prefix || values.session || values.agent || values['no-open']) throw new Error('Use --stop with an optional --project only.');
      console.log(await stopReader(values.project) ? 'Even reader stopped.' : 'No reader-started Even server is running.');
    } else {
      const browserUrl = await launchReader({
        project: values.project, prefix, session: values.session, agent: values.agent,
      });
      if (values['no-open']) console.log(browserUrl);
      else {
        const opened = await openBrowser(browserUrl, {
          waitForExit: true,
          onFailure: () => console.error('Could not open a browser automatically. Open ' + browserUrl),
        });
        if (!opened) process.exitCode = 1;
      }
    }
  } else if (command === 'setup') {
    if (values.port !== '0' || values['eve-headers'] || values.session || values.agent || values.stop || values['no-open']) {
      throw new Error('Setup accepts --project and --disable.');
    }
    console.log(await configureReader(await loadEve(values.project), { disable: values.disable }));
  } else {
    if (values.session || values.agent || values.stop) throw new Error('These options require even reader.');
    const port = Number(values.port);
    if (!/^\d+$/.test(values.port) || !Number.isInteger(port) || port > 65535) {
      throw new Error('Port must be an integer from 0 through 65535.');
    }
    let eveHeaders;
    if (values['eve-headers']) {
      eveHeaders = JSON.parse(await readFile(values['eve-headers'], 'utf8'));
      if (!eveHeaders || Array.isArray(eveHeaders) || typeof eveHeaders !== 'object' ||
          Object.values(eveHeaders).some(value => typeof value !== 'string')) {
        throw new Error('Eve headers file must contain a JSON object of string header values.');
      }
      const validated = new Headers(eveHeaders);
      if (['host', 'origin', 'content-length', 'connection', 'transfer-encoding'].some(name => validated.has(name)) ||
          [...validated.keys()].some(name => name.startsWith('x-eve-dev-'))) {
        throw new Error('Eve headers file contains a reserved transport header.');
      }
      eveHeaders = Object.fromEntries(validated);
    }
    const adapter = await loadEve(values.project);
    const server = await startServer(adapter, { port, eveHeaders });
    try {
      const registry = await readerRegistry(adapter.project);
      await registry.locked(async () => {
        if (!(await registry.active())) await registry.publish(server);
      });
    } catch (error) {
      console.error('Could not register this Even launch for the reader: ' + error.message);
    }
    console.log(JSON.stringify({ url: server.url, browserUrl: server.browserUrl, token: server.token, project: adapter.project, eveVersion: adapter.version }));
    if (!values['no-open']) openBrowser(server.browserUrl, {
      onFailure: () => console.error('Could not open a browser automatically. Open the browserUrl printed above.'),
    });
    let stopping = false;
    const stop = async () => {
      if (stopping) return;
      stopping = true;
      await server.close();
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
