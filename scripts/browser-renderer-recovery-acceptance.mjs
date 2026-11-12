const endpoint = process.env.NEXUS_CDP_ENDPOINT ?? 'http://127.0.0.1:9222';
const appUrl = process.env.NEXUS_APP_URL ?? 'http://127.0.0.1:4173/#/studio';
const navigationUrl = new URL(appUrl);
navigationUrl.searchParams.set('renderer-recovery-run', String(Date.now()));

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.errors = [];
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      if (message.method === 'Runtime.exceptionThrown') {
        this.errors.push(message.params.exceptionDetails?.text ?? 'Runtime exception');
      }
      if (message.method === 'Runtime.consoleAPICalled'
        && (message.params.type === 'error' || message.params.type === 'assert')) {
        this.errors.push(message.params.args
          .map((argument) => argument.value ?? argument.description)
          .join(' '));
      }
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        this.errors.push(message.params.entry.text);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }
}

async function connect() {
  let targets;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      targets = await fetch(`${endpoint}/json/list`).then((response) => response.json());
      if (targets.some((target) => target.type === 'page')) break;
    } catch {
      // Chromium may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const target = targets?.find((candidate) => candidate.type === 'page');
  if (!target) throw new Error('No Chromium page target became available.');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  return new CdpClient(socket);
}

async function waitFor(client, expression, description, timeoutMs = 30_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await client.evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

const badgeExpression = (label) => (
  `[...document.querySelectorAll('.status-badge')].some((node) => node.textContent.trim() === ${JSON.stringify(label)})`
);

const client = await connect();
await Promise.all([
  client.send('Page.enable'),
  client.send('Runtime.enable'),
  client.send('Log.enable'),
]);
await client.evaluate(`(() => {
  window.__nexusRecoveryNavigationMarker = true;
  return true;
})()`);
await client.send('Page.navigate', { url: navigationUrl.toString() });
await waitFor(
  client,
  `window.__nexusRecoveryNavigationMarker !== true`,
  'fresh application document',
);
await waitFor(client, `document.readyState === 'complete'`, 'application load');
await waitFor(client, `document.body.innerText.includes('PUZZLE STUDIO')`, 'Puzzle Studio');
await waitFor(client, badgeExpression('SYNCED'), 'initial renderer synchronization');
await waitFor(
  client,
  `document.querySelector('.studio-actionbar__status span')?.textContent.trim() === '0 moves'`,
  'clean logical state',
);

const initial = await client.evaluate(`(() => ({
  moves: document.querySelector('.studio-actionbar__status span')?.textContent.trim(),
  stateKey: document.querySelector('.state-hash code')?.dataset.stateKey,
}))()`);

await client.evaluate(`(() => {
  localStorage.setItem('nexus.animation-duration-ms', '1200');
  location.reload();
  return true;
})()`);
await waitFor(client, `document.body.innerText.includes('PUZZLE STUDIO')`, 'reloaded Puzzle Studio');
await waitFor(client, badgeExpression('SYNCED'), 'renderer after reload');

await client.evaluate(`(() => {
  const button = [...document.querySelectorAll('.move-pad button')]
    .find((candidate) => candidate.textContent.trim() === 'R');
  if (!button || button.disabled) return false;
  button.click();
  return true;
})()`);
await waitFor(client, badgeExpression('ANIMATING'), 'active layer animation');

const extensionAvailable = await client.evaluate(`(() => {
  const canvas = document.querySelector('.puzzle-viewport canvas');
  const context = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
  window.__nexusLoseContext = context?.getExtension('WEBGL_lose_context');
  if (!window.__nexusLoseContext) return false;
  window.__nexusLoseContext.loseContext();
  return true;
})()`);
if (!extensionAvailable) throw new Error('WEBGL_lose_context is unavailable in this Chromium run.');
await waitFor(client, badgeExpression('CONTEXT LOST'), 'context-loss badge');
await waitFor(
  client,
  `document.body.innerText.includes('The logical puzzle state is safe')`,
  'accessible context-loss fallback',
);

await client.evaluate(`new Promise((resolve) => setTimeout(() => {
  window.__nexusLoseContext.restoreContext();
  resolve(true);
}, 150))`);
await waitFor(client, badgeExpression('SYNCED'), 'context restoration and resynchronization');
await waitFor(
  client,
  `document.querySelector('.studio-actionbar__status span')?.textContent.trim() === '1 move'`,
  'logical move preservation after context recovery',
);

await client.evaluate(`(() => {
  const button = [...document.querySelectorAll('.move-pad button')]
    .find((candidate) => candidate.textContent.trim() === 'U');
  if (!button || button.disabled) return false;
  button.click();
  location.hash = '/history';
  return true;
})()`);
await waitFor(client, `document.body.innerText.includes('HISTORY')`, 'navigation during animation');
await client.evaluate(`location.hash = '/studio'`);
await waitFor(client, `document.body.innerText.includes('PUZZLE STUDIO')`, 'viewport remount');
await waitFor(client, badgeExpression('SYNCED'), 'remounted renderer synchronization', 60_000);
await waitFor(
  client,
  `document.querySelector('.studio-actionbar__status span')?.textContent.trim() === '2 moves'`,
  'logical moves after interrupted navigation',
  60_000,
);

const final = await client.evaluate(`(() => ({
  moves: document.querySelector('.studio-actionbar__status span')?.textContent.trim(),
  badges: [...document.querySelectorAll('.status-badge')].map((node) => node.textContent.trim()),
  fallbackVisible: Boolean(document.querySelector('.viewport-renderer-fallback')),
  stateKey: document.querySelector('.state-hash code')?.dataset.stateKey,
}))()`);

if (client.errors.length > 0) {
  throw new Error(`Browser reported errors: ${client.errors.join(' | ')}`);
}
if (final.stateKey === initial.stateKey) {
  throw new Error('Renderer recovery acceptance did not preserve the two logical moves.');
}

console.log(JSON.stringify({ initial, final, errors: client.errors }, null, 2));
client.socket.close();
