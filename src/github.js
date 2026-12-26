import { validateContent } from './content.js';

const owner = 'charantejakumbaji';
const ownerId = 201133171;
const branch = 'main';
const file = '/repos/charantejakumbaji/charantejakumbaji.github.io/contents/public/content.json';

function encode(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data, null, 2) + '\n');
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// Keep the credential within the session. No form, URL, storage or commit contains it.
export async function connect(token) {
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(token))
    throw new Error('Paste a fine-grained GitHub token.');
  async function request(path, body) {
    if (!token) throw new Error('Please reconnect to GitHub.');
    let response;
    try {
      response = await fetch('https://api.github.com' + path, {
        method: body ? 'PUT' : 'GET',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(30000),
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: 'Bearer ' + token,
          'X-GitHub-Api-Version': '2026-03-10',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new Error(
        'GitHub did not respond. Check your connection and the repository before retrying.',
      );
    }
    if (response.status === 401)
      throw new Error('Token invalid or expired. Reconnect with a new token.');
    if (response.status === 409)
      throw new Error(
        'Another edit was published. Export a backup, reload and merge your changes with the latest version.',
      );
    if (response.status === 403 || response.status === 404)
      throw new Error(
        'Check token access to this repository, Contents read and write permission, and main branch rules.',
      );
    if (response.status === 422)
      throw new Error('GitHub rejected this edit. Check for a newer version or a rule on main.');
    if (!response.ok)
      throw new Error('GitHub returned an error (' + response.status + '). Please retry.');
    return response.json();
  }
  const account = await request('/user');
  if (account.id !== ownerId || account.login !== owner)
    throw new Error('Only the portfolio owner can sign in.');
  const source = await request(file + '?ref=' + branch);
  if (!source.sha || source.encoding !== 'base64')
    throw new Error('The portfolio file is unavailable.');
  const bytes = Uint8Array.from(atob(source.content), (c) => c.charCodeAt(0));
  const content = validateContent(JSON.parse(new TextDecoder().decode(bytes)));
  let sha = source.sha;
  return {
    content,
    disconnect() {
      token = '';
    },
    async publish(next) {
      const data = validateContent(next);
      if (JSON.stringify(data) === JSON.stringify(this.content))
        throw new Error('No changes to publish.');
      const update = await request(file, {
        message: 'Update portfolio content',
        content: encode(data),
        sha,
        branch,
      });
      sha = update.content.sha;
      this.content = data;
      return update.commit.sha;
    },
  };
}
