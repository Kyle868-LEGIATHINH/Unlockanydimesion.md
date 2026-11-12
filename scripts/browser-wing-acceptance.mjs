const endpoint = process.env.NEXUS_CDP_ENDPOINT ?? 'http://127.0.0.1:9222';
const appUrl = process.env.NEXUS_APP_URL ?? 'http://127.0.0.1:4173/#/studio';
const navigationUrl = new URL(appUrl);
navigationUrl.searchParams.set('wing-run', String(Date.now()));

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
        this.errors.push(message.params.args.map((argument) => argument.value ?? argument.description).join(' '));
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
      // Chrome may still be starting.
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

const diagnosticExpression = (label, expected) => `(() => {
  const row = [...document.querySelectorAll('.technical-list > div')]
    .find((candidate) => candidate.querySelector('dt')?.textContent.trim() === ${JSON.stringify(label)});
  return row?.querySelector('dd')?.textContent.trim() === ${JSON.stringify(expected)};
})()`;

async function clickStage(client, button, diagnostic, expected = 'YES') {
  await waitFor(client, buttonExpression(button), `${button} button`);
  if (!await client.evaluate(clickButtonExpression(button))) {
    throw new Error(`Could not click ${button}.`);
  }
  await waitFor(
    client,
    diagnosticExpression(diagnostic, expected),
    `${diagnostic} = ${expected}`,
    90_000,
  );
  await waitFor(
    client,
    `document.body.innerText.includes('SYNCED')`,
    'renderer synchronization',
    30_000,
  );
}

const client = await connect();
await Promise.all([
  client.send('Page.enable'),
  client.send('Runtime.enable'),
  client.send('Log.enable'),
]);
await client.evaluate(`(() => {
  window.__nexusWingNavigationMarker = true;
  return true;
})()`);
await client.send('Page.navigate', { url: navigationUrl.toString() });
await waitFor(
  client,
  `window.__nexusWingNavigationMarker !== true`,
  'fresh application document',
);
await waitFor(client, `document.readyState === 'complete'`, 'application load');
await waitFor(client, `document.body.innerText.includes('PUZZLE STUDIO')`, 'Puzzle Studio');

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
await waitFor(client, diagnosticExpression('Dimensions', '4×4×4'), '4×4 puzzle creation');

const scramble = "Rw U' Fw2 L Dw' B2 Uw R' Fw D2 Lw' B";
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

await client.evaluate(`location.hash = '/solver'`);
await waitFor(client, `document.body.innerText.includes('4×4 REDUCTION DIAGNOSTICS')`, 'Solver page');
await client.evaluate(`(() => {
  const input = document.querySelector('.speed-control input');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, '80');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return input.value;
})()`);

const initial = await client.evaluate(`(() => Object.fromEntries(
  [...document.querySelectorAll('.technical-list > div')]
    .map((row) => [row.querySelector('dt')?.textContent.trim(), row.querySelector('dd')?.textContent.trim()])
))()`);

await clickStage(client, 'Run verified U/D center phase', 'U/D pair grouped');
await clickStage(client, 'Separate U/D center colors', 'U/D colors separated');
await clickStage(client, 'Group F/B center pair', 'F/B pair grouped');
await clickStage(client, 'Solve remaining center faces', 'Centers canonical');
await clickStage(client, 'Pair all 12 dedges', 'Paired dedges', '12 / 12');

await waitFor(client, diagnosticExpression('Reduction ready', 'YES'), 'reduction readiness');
await waitFor(client, `document.body.innerText.includes('All 12 dedges verified')`, 'wing completion message');
await waitFor(client, `document.body.innerText.includes('STATE VALID')`, 'valid state badge');
await waitFor(client, `document.body.innerText.includes('SYNCED')`, 'synchronized renderer badge');

const final = await client.evaluate(`(() => ({
  diagnostics: Object.fromEntries(
    [...document.querySelectorAll('.technical-list > div')]
      .map((row) => [row.querySelector('dt')?.textContent.trim(), row.querySelector('dd')?.textContent.trim()])
  ),
  completion: [...document.querySelectorAll('.inline-message')].map((node) => node.textContent.trim()),
  animation: document.querySelector('.speed-control code')?.textContent.trim(),
  badges: [...document.querySelectorAll('.status-badge')].map((node) => node.textContent.trim()),
}))()`);

await client.evaluate(`location.hash = '/studio'`);
await waitFor(client, `document.body.innerText.includes('PUZZLE STUDIO')`, 'navigation away');
await client.evaluate(`location.hash = '/solver'`);
await waitFor(client, diagnosticExpression('Paired dedges', '12 / 12'), 'paired state after remount');
await waitFor(client, `document.body.innerText.includes('SYNCED')`, 'synchronization after remount');

const remount = await client.evaluate(`(() => ({
  paired: [...document.querySelectorAll('.technical-list > div')]
    .find((row) => row.querySelector('dt')?.textContent.trim() === 'Paired dedges')
    ?.querySelector('dd')?.textContent.trim(),
  valid: document.body.innerText.includes('STATE VALID'),
  synced: document.body.innerText.includes('SYNCED'),
}))()`);

if (client.errors.length > 0) {
  throw new Error(`Browser reported errors: ${client.errors.join(' | ')}`);
}

console.log(JSON.stringify({ scramble, initial, final, remount, errors: client.errors }, null, 2));
client.socket.close();
