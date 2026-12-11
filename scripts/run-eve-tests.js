import { realpathSync } from 'node:fs';
import { run } from 'node:test';

const files = process.argv.slice(2).map(file => realpathSync(file));
const passing = new Set();

for await (const { type, data } of run({ files })) {
  if (type === 'test:stdout' || type === 'test:stderr') process.stdout.write(data.message);
  if (type === 'test:fail') console.error(data.name, data.details.error);
  if (type !== 'test:summary' || !data.file) continue;
  const { passed, failed, skipped, cancelled, todo } = data.counts;
  if (passed && !(failed || skipped || cancelled || todo)) passing.add(data.file);
}

for (const file of files) {
  if (passing.has(file)) continue;
  console.error('Required Eve checks did not all run and pass in ' + file);
  process.exitCode = 1;
}
