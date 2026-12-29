import * as tasks from 'azure-pipelines-task-lib/task';

type EndpointApi = Pick<typeof tasks, 'getEndpointAuthorization' | 'setSecret'>;

export function getGithubToken(connection: string, api: EndpointApi = tasks): string {
  let auth: tasks.EndpointAuthorization | undefined;
  try {
    auth = api.getEndpointAuthorization(connection, true);
  } catch {
    // SDK errors may include the raw endpoint authorization.
    throw new Error('Could not read the GitHub service connection.');
  }
  if (!auth) throw new Error('GitHub service connection is unavailable. Check pipeline permissions.');

  // GitHub App connections declared as InstallationToken can arrive as Token at runtime.
  if (auth.scheme !== 'Token' && auth.scheme !== 'InstallationToken') {
    throw new Error('Expected a GitHub App service connection.');
  }
  const token = auth.parameters?.AccessToken ?? auth.parameters?.accessToken;
  if (typeof token !== 'string' || !token || /\s|\$\(/.test(token)) {
    throw new Error('The GitHub service connection did not provide a valid access token.');
  }
  api.setSecret(token);
  return token;
}
