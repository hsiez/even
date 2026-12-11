const part = '(?:0|[1-9][0-9]*)';
const core = part + '\\.' + part + '\\.' + part;
export const stableVersion = new RegExp('^' + core + '$');
export const exactVersion = new RegExp('^' + core + '(?:-[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$');

export function readRecommendations(index) {
  const recommended = index?.recommended;
  if (index?.schemaVersion !== 1 || !recommended || typeof recommended !== 'object' || Array.isArray(recommended)) {
    throw new Error('The eve-reader compatibility index has an invalid schema.');
  }
  for (const [eve, workbench] of Object.entries(recommended)) {
    if (!exactVersion.test(eve) || typeof workbench !== 'string' || !stableVersion.test(workbench)) {
      throw new Error('The eve-reader compatibility index contains an invalid version.');
    }
  }
  return recommended;
}
