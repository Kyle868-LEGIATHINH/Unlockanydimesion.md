const endpoint = process.env.NEXUS_CDP_ENDPOINT ?? 'http://127.0.0.1:9222';
const appUrl = process.env.NEXUS_APP_URL ?? 'http://127.0.0.1:4173/#/studio';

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

async function waitFor(client, expression, description, timeoutMs = 60_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await client.evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

const buttonExpression = (label) => `(() => {
  const normalize = (value) => value.replace(/\\s+/g, ' ').trim();
  return [...document.querySelectorAll('button')]
    .some((button) => normalize(button.textContent).includes(${JSON.stringify(label)}) && !button.disabled);
})()`;

const clickButtonExpression = (label) => `(() => {
  const normalize = (value) => value.replace(/\\s+/g, ' ').trim();
  const button = [...document.querySelectorAll('button')]
    .find((candidate) => normalize(candidate.textContent).includes(${JSON.stringify(label)}) && !candidate.disabled);
  if (!button) return false;
  button.click();
  return true;
})()`;

const badgeExpression = (label) => (
  `[...document.querySelectorAll('.status-badge')].some((node) => node.textContent.trim() === ${JSON.stringify(label)})`
);

async function navigateFresh(client, hash = '#/studio') {
  const navigationUrl = new URL(appUrl);
  navigationUrl.searchParams.set('solver-navigation-run', String(Date.now()));
  navigationUrl.hash = hash;
  await client.evaluate(`(() => {
    window.__nexusSolverNavigationMarker = true;
    return true;
  })()`);
  await client.send('Page.navigate', { url: navigationUrl.toString() });
  await waitFor(
    client,
    `window.__nexusSolverNavigationMarker !== true`,
    'fresh application document',
  );
  await waitFor(client, `document.readyState === 'complete'`, 'application load');
}

async function applyCustomScramble(client, scramble) {
  await client.evaluate(`(() => {
    const textarea = document.querySelector('textarea[aria-label="Custom scramble notation"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(textarea, ${JSON.stringify(scramble)});
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    return textarea.value;
  })()`);
  await waitFor(client, buttonExpression('Apply Scramble'), 'Apply Scramble button');
  await client.evaluate(clickButtonExpression('Apply Scramble'));
  await waitFor(
    client,
    `document.body.innerText.includes('Scramble applied through the NEXUS Move Engine')`,
    'custom scramble application',
  );
}

async function createFourByFour(client) {
  await client.evaluate(`(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const inputs = [...document.querySelectorAll('.dimension-inputs input')];
    for (const input of inputs) {
      setter.call(input, '4');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return inputs.length;
  })()`);
  await waitFor(client, buttonExpression('Create 4×4×4'), '4×4 create button');
  await client.evaluate(clickButtonExpression('Create 4×4×4'));
}

const client = await connect();
await Promise.all([
  client.send('Page.enable'),
  client.send('Runtime.enable'),
  client.send('Log.enable'),
]);

await navigateFresh(client);
await waitFor(client, `document.body.innerText.includes('PUZZLE STUDIO')`, 'Puzzle Studio');
await waitFor(client, badgeExpression('SYNCED'), 'initial renderer synchronization');
await applyCustomScramble(client, "R U F2 L D'");

await client.evaluate(`location.hash = '/solver'`);
await waitFor(client, `document.body.innerText.includes('3D SOLVER')`, 'Solver page');
await client.evaluate(`(() => {
  const input = document.querySelector('.speed-control input');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, '1200');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return input.value;
})()`);
await waitFor(client, buttonExpression('Solve current state'), 'Solve current state button');
await client.evaluate(clickButtonExpression('Solve current state'));
await waitFor(
  client,
  `document.body.innerText.includes('Replay reached solved state')`,
  'verified 3×3 solution',
  120_000,
);
await client.evaluate(`(() => {
  const button = document.querySelector('button[aria-label="Play solution"]');
  if (!button || button.disabled) return false;
  button.click();
  return true;
})()`);
await waitFor(client, badgeExpression('ANIMATING'), 'solution animation');
await client.evaluate(`location.hash = '/history'`);
await waitFor(client, `document.body.innerText.includes('HISTORY')`, 'navigation during solution animation');
await client.evaluate(`location.hash = '/solver'`);
await waitFor(client, `document.body.innerText.includes('3D SOLVER')`, 'solver remount');
await waitFor(
  client,
  `document.querySelector('.playback-progress__labels strong')?.textContent.trim() === 'COMPLETED'`,
  'solution completion after navigation',
  120_000,
);
await waitFor(client, badgeExpression('SOLVED'), 'solved state after navigation');
await waitFor(client, badgeExpression('SYNCED'), 'renderer synchronization after solution navigation');

const playback = await client.evaluate(`(() => ({
  progress: document.querySelector('.playback-progress__labels span')?.textContent.trim(),
  status: document.querySelector('.playback-progress__labels strong')?.textContent.trim(),
  badges: [...document.querySelectorAll('.status-badge')].map((node) => node.textContent.trim()),
}))()`);

await navigateFresh(client);
await waitFor(client, `document.body.innerText.includes('PUZZLE STUDIO')`, 'fresh Puzzle Studio');
await waitFor(client, badgeExpression('SYNCED'), 'fresh renderer synchronization');
await createFourByFour(client);
const fourByFourScramble = "Rw U' Fw2 L Dw' B2 Uw R' Fw D2 Lw' B";
await applyCustomScramble(client, fourByFourScramble);
await client.evaluate(`location.hash = '/solver'`);
await waitFor(client, `document.body.innerText.includes('4×4 Verified Reduction Solver')`, '4×4 solver');
await waitFor(client, buttonExpression('Solve current state'), '4×4 solve button');

const solveStarted = await client.evaluate(`(() => {
  const normalize = (value) => value.replace(/\\s+/g, ' ').trim();
  const button = [...document.querySelectorAll('button')]
    .find((candidate) => normalize(candidate.textContent).includes('Solve current state') && !candidate.disabled);
  if (!button) return false;
  button.click();
  location.hash = '/history';
  return true;
})()`);
if (!solveStarted) throw new Error('Could not start the full 4×4 solve.');
await waitFor(client, `document.body.innerText.includes('HISTORY')`, 'navigation during 4×4 reduction');
await client.evaluate(`location.hash = '/solver'`);
await waitFor(client, `document.body.innerText.includes('4×4 Verified Reduction Solver')`, '4×4 solver remount');
await waitFor(
  client,
  `document.body.innerText.includes('Replay reached solved state')`,
  'verified 4×4 result after navigation',
  120_000,
);
await waitFor(client, badgeExpression('SYNCED'), 'renderer synchronization after 4×4 solve navigation');

const reduction = await client.evaluate(`(() => ({
  playback: document.querySelector('.playback-progress__labels span')?.textContent.trim(),
  status: document.querySelector('.playback-progress__labels strong')?.textContent.trim(),
  verification: document.querySelector('.verification-card strong')?.textContent.trim(),
  badges: [...document.querySelectorAll('.status-badge')].map((node) => node.textContent.trim()),
}))()`);

if (client.errors.length > 0) {
  throw new Error(`Browser reported errors: ${client.errors.join(' | ')}`);
}

console.log(JSON.stringify({ playback, reduction, errors: client.errors }, null, 2));
client.socket.close();
