import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const executable = process.env.CIVICREADY_CHROMIUM;
if (!executable) throw new Error('Set CIVICREADY_CHROMIUM to an installed Chromium or headless-shell executable.');
const profile = await mkdtemp(join(tmpdir(), 'civicready-browser-'));
const port = process.env.CIVICREADY_BROWSER_PORT ?? '3098';
const base = `http://127.0.0.1:${port}`;
const backend = spawn(process.execPath, ['scripts/start.mjs'], {
  env: { ...process.env, PORT: port, ENABLE_SYNTHETIC_ANALYSIS: 'true' }, stdio: 'ignore',
});
const chrome = spawn(executable, [
  '--headless', '--disable-gpu', '--disable-background-networking', '--remote-debugging-port=0',
  ...(process.env.CIVICREADY_BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
  `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
const pending = new Map();
let socket;
let nextId = 0;
async function until(probe, name, timeout = 10_000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const result = await probe();
    if (result) return result;
    await delay(120);
  }
  throw new Error(`Timed out: ${name}`);
}
function cdp(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 6000);
    pending.set(id, (message) => {
      clearTimeout(timer);
      if (message.error) reject(new Error(`CDP command failed: ${method}`));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
const evaluate = async (expression) => {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error('Browser evaluation failed');
  return result.result.value;
};
const visible = (text, timeout) => until(() => evaluate(`document.body?.innerText.includes(${JSON.stringify(text)})`), text, timeout);
const click = (text) => until(() => evaluate(`(() => {
  const item = [...document.querySelectorAll('button,a')].find(item => (item.textContent.trim() === ${JSON.stringify(text)} || item.getAttribute('aria-label') === ${JSON.stringify(text)}) && !item.disabled && item.getClientRects().length);
  if (item) item.click();
  return Boolean(item);
})()`), `click ${text}`);
async function assertLayout(page) {
  const { content, viewport } = await evaluate('({ content: document.documentElement.scrollWidth, viewport: window.innerWidth })');
  assert.ok(content <= viewport + 1, `${page} overflows the ${viewport} px viewport (content width ${content})`);
}
async function setField(selector, value) {
  await evaluate(`(() => {
    const field = document.querySelector(${JSON.stringify(selector)});
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(value)});
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
}
async function checkPublicNavigation(width) {
  await cdp('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 768 });
  await cdp('Page.navigate', { url: base });
  await visible('Supported services');
  await assertLayout('Home');
  await setField('#landing-service-search', 'driving');
  await click('Find Service');
  await visible('First-time light-vehicle driving licence');
  assert.ok(!(await evaluate('document.querySelector("main").innerText')).includes('First-time ordinary passport'));
  await assertLayout('Filtered catalogue');
  await setField('main input[type=search]', 'no matching result');
  await visible('No matching government services found');
  await click('Reset filters');
  await visible('First-time ordinary passport');
  assert.equal(await evaluate('new URL(location.href).search'), '');
  if (width < 1024) await click('Open navigation menu');
  await click('AI Assistant');
  await visible('What are you applying for?');
  await assertLayout('Assistant');
  await setField('input[aria-label="Ask AI Assistant"]', 'How do I apply for police clearance?');
  await click('Send');
  await visible('does not have a reviewed guide');
  await assertLayout('Assistant response');
}
async function selectRadio(name, value) {
  await until(() => evaluate(`(() => {
    const field = document.querySelector('input[name="${name}"][value="${value}"]');
    field?.click();
    return Boolean(field);
  })()`), `choose ${name}`);
}
async function checkExpandedGuides() {
  for (const [id, title, expected] of [
    ['birth-certificate-copy', 'Certified birth certificate copy', 'Stamped, self-addressed envelope'],
    ['driving-licence-new', 'First-time light-vehicle driving licence', 'NTMI Aptitude Medical Certificate'],
  ]) {
    await cdp('Page.navigate', { url: `${base}/services/${id}` });
    await visible(title);
    await assertLayout(title);
    await click('Start document readiness check');
    await click('Eligibility');
    await selectRadio('scopeConfirmed', 'yes');
    if (id === 'birth-certificate-copy') await selectRadio('postalDelivery', 'yes');
    await click('Checklist');
    await visible('Step 3 of 7');
    await visible(expected);
    await assertLayout(`${title} checklist`);
    await click('Upload');
    await visible('Step 4 of 7');
    assert.equal(await evaluate('[...document.querySelectorAll("button")].find(button => button.textContent.trim() === "Analyze sample").disabled'), true);
    await assertLayout(`${title} upload`);
    await click('Analysis');
    await click('Calculate Readiness Results');
    await visible('Step 6 of 7');
    await click('Open Printable Report');
    await visible('Requirement Breakdown');
    await assertLayout(`${title} report`);
    const print = await cdp('Page.printToPDF', { printBackground: true });
    assert.equal(Buffer.from(print.data, 'base64').subarray(0, 5).toString(), '%PDF-');
  }
  await click('Open navigation menu');
  await click('Dashboard');
  await visible('Citizen Dashboard');
  await assertLayout('Dashboard with assessment');
  await click('Open navigation menu');
  await click('Documents');
  await visible('No documents have been analyzed');
  await assertLayout('Documents');
  await click('Open navigation menu');
  await click('Settings');
  await click('Dark');
  assert.equal(await evaluate('document.documentElement.classList.contains("dark")'), true);
  await assertLayout('Dark settings');
  await cdp('Page.navigate', { url: base });
  for (const language of ['si', 'ta']) {
    await until(() => evaluate(`(() => {
      const selector = document.querySelector('header select');
      if (!selector) return false;
      selector.value = '${language}';
      selector.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`), 'language selector');
    await until(() => evaluate(`document.documentElement.lang === '${language}'`), 'selected page language');
    await assertLayout(`Home in ${language}`);
  }
  console.log('Chromium 390 px verified: expanded guides, upload controls, readiness reports, PDF print, dashboard, documents, dark mode and language switching.');
}

try {
  await until(async () => (await fetch(base + '/api/health').catch(() => undefined))?.ok, 'backend');
  const debug = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => ''), 'Chromium debug port');
  const debugPort = debug.split(/\r?\n/)[0];
  const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  if (process.env.CIVICREADY_GUIDES_ONLY === '1') {
    await cdp('Network.enable');
    await cdp('Network.setBlockedURLs', { urls: ['https://fonts.googleapis.com/*', 'https://fonts.gstatic.com/*'] });
    for (const width of [320, 390, 768, 1440]) await checkPublicNavigation(width);
    console.log('Chromium public journeys verified at 320, 390, 768 and 1440 px.');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await checkExpandedGuides();
  } else {
    await cdp('Page.navigate', { url: base + '/assistant' });
    await visible('I need to get a passport. How do I do that?');
    await click('I need to get a passport. How do I do that?');
    await visible('Open the passport checklist', 34_000);
    const sourceHrefs = await evaluate(`[...document.querySelectorAll('a[href*="immigration.gov.lk"]')].map(a => a.href)`);
    assert.ok(sourceHrefs.length > 0 && sourceHrefs.every((href) => new URL(href).hostname === 'www.immigration.gov.lk'));
    await assertLayout('Assistant');
    await click('Open the passport checklist');
    await click('Start document readiness check');
    await visible('Step 1 of 7');
    await click('Eligibility');
    await visible('Is this your first ordinary passport');
    for (const [name, value] of [['scopeConfirmed', 'yes'], ['marriedName', 'no'], ['includeProfession', 'no']]) {
      await selectRadio(name, value);
    }
    await click('Upload');
    await visible('Step 4 of 7');
    for (const requirementId of ['req-passport-form', 'req-passport-birth-cert', 'req-passport-nic', 'req-passport-photo-slip']) {
      assert.equal(await evaluate(`(() => {
        const select = document.querySelector('#target-requirement-select');
        if (!select || ![...select.options].some(option => option.value === '${requirementId}')) return false;
        select.value = '${requirementId}';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()`), true);
      await until(() => evaluate(`(() => {
        const box = [...document.querySelectorAll('input[type=checkbox]')].find(item => item.getClientRects().length);
        if (!box || box.disabled) return false;
        if (!box.checked) box.click();
        return true;
      })()`), 'synthetic consent');
      await click('Analyze sample');
      await visible('Analysis finished.', 34_000);
    }
    await click('Review Analysis Results');
    await visible('Step 5 of 7');
    await until(() => evaluate(`(() => {
      const candidates = [...document.querySelectorAll('button')].filter(button => /assess|readiness/i.test(button.textContent) && !button.disabled && button.getClientRects().length);
      const button = candidates.find(button => /run|calculate|check|generate/i.test(button.textContent));
      if (!button) return false;
      button.click();
      return true;
    })()`), 'run readiness assessment');
    await visible('Step 6 of 7');
    await visible('100%');
    await click('Open Printable Report');
    await visible('100%');
    await assertLayout('Report');
    const print = await cdp('Page.printToPDF', { printBackground: true });
    assert.equal(Buffer.from(print.data, 'base64').subarray(0, 5).toString(), '%PDF-');
    console.log('Chromium 390 px live passport journey verified: source citations, four synthetic analyses, 100% and PDF print.');
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Browser smoke failed.');
  process.exitCode = 1;
} finally {
  socket?.close();
  chrome.kill();
  backend.kill();
}
