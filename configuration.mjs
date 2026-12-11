import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function installedDataRoot() {
  const pkgDir = dirname(fileURLToPath(import.meta.url));
  const maybeScope = dirname(pkgDir);
  const nodeModules = basename(maybeScope).startsWith('@') ? dirname(maybeScope) : maybeScope;
  if (basename(nodeModules) !== 'node_modules') return undefined;
  const installDir = dirname(nodeModules);
  const npmDir = dirname(installDir);
  const pluginsDir = dirname(npmDir);
  if (basename(npmDir) === 'npm' && basename(pluginsDir) === 'plugins') {
    return dirname(pluginsDir);
  }
  return undefined;
}

function nativeIdentity(request) {
  const { scope, principalId } = request ?? {};
  if (!scope || typeof principalId !== 'string' || !principalId) {
    throw new Error('Mobile QR bridge requires a local Runtime identity');
  }
  const scopeKey = JSON.stringify([scope.tenantId, scope.accountId, scope.agentId]);
  return createHash('sha256')
    .update(JSON.stringify([scopeKey, principalId]))
    .digest('hex');
}

/**
 * Shared stateDir convention: <dataRoot>/secure-transport/<identity>
 * Allows multiple independent plugins mounted on @justfeng/hh-secure-transport
 * to share the same Host identity and trusted-devices registry.
 */
export async function resolveRuntimeOptions(request) {
  const installedRoot = installedDataRoot();
  if (installedRoot) {
    const identity = nativeIdentity(request);
    return {
      connectionFile: join(installedRoot, 'native', identity, 'desktop-connection.json'),
      stateDir: join(installedRoot, 'secure-transport', identity),
      owner: request.scope,
    };
  }
  const connectionFile = process.env.HH_DEV_CONNECTION_FILE;
  const dataRoot = process.env.HH_DEV_DATA_ROOT;
  if (!connectionFile || !dataRoot) {
    throw new Error('Requires hi harness Runtime (installed plugin or dev --local-plugin)');
  }
  const resolvedConnection = resolve(connectionFile);
  const connection = JSON.parse(await readFile(resolvedConnection, 'utf8'));
  return {
    connectionFile: resolvedConnection,
    connection,
    stateDir: join(resolve(dataRoot), 'secure-transport'),
    owner: connection.scope ?? request?.scope,
  };
}
