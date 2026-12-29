import { ITaskContext } from './context';
import { ILogger } from './logger';

const SECRET_KEY_TOKENS = ['token', 'password', 'secret', 'key', 'passphrase', 'credential'];
const DEFAULT_OUTPUT_VARIABLE_PREFIX = 'JRELEASER_';

export function exportVariables(
  properties: Array<[string, string]>,
  ctx: Pick<ITaskContext, 'setVariable'>,
  logger: ILogger,
): void {
  const exportedNames: string[] = [];
  const exportedNameToKey = new Map<string, string>();
  for (const [key, value] of properties) {
    if (key === '') continue;
    if (isSecretLikePropertyKey(key)) {
      logger.warning(`Skipping JReleaser output property '${key}' because the key looks secret-like`);
      continue;
    }

    const variableName = normalizeOutputVariableName(key);
    if (variableName === '') {
      logger.warning(`Skipping JReleaser output property '${key}' because it does not produce a valid variable name`);
      continue;
    }

    const existingKey = exportedNameToKey.get(variableName);
    if (existingKey) {
      logger.warning(
        `Skipping JReleaser output property '${key}' because it normalizes to '${variableName}', already used by '${existingKey}'`,
      );
      continue;
    }

    ctx.setVariable(variableName, value, false, true);
    exportedNameToKey.set(variableName, key);
    exportedNames.push(variableName);
  }

  if (exportedNames.length > 0) {
    logger.debug(`Exported JReleaser output variables: ${exportedNames.join(', ')}`);
  }
}

function normalizeOutputVariableName(key: string, prefix = DEFAULT_OUTPUT_VARIABLE_PREFIX): string {
  const normalizedKey = key
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_')
    .toUpperCase();

  return normalizedKey === '' ? '' : `${prefix}${normalizedKey}`;
}

function isSecretLikePropertyKey(key: string): boolean {
  const lowerKey = key.toLowerCase();
  return SECRET_KEY_TOKENS.some(token => lowerKey.includes(token));
}
