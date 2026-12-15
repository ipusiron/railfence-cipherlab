const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');

test('CSP and referrer restrict resources without inline exceptions', () => {
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  for (const rule of ["script-src 'self'", "style-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) {
    assert.ok(html.includes(rule));
  }
  assert.doesNotMatch(html, /unsafe-inline|frame-ancestors|\sstyle\s*=|\son\w+\s*=/i);
  assert.match(html, /name="referrer" content="no-referrer"/);
  assert.match(html, /<noscript\b[^>]*>/);
});

test('tabs, modal, labels, button types, external links, and length bounds', () => {
  assert.match(html, /role="tablist"/);
  for (const tag of html.match(/<button\b[^>]*>/g)) assert.match(tag, /type="button"/);
  for (const tag of html.match(/<[^>]*role="tab"[^>]*>/g)) {
    assert.match(tag, /aria-selected="(?:true|false)"/);
    assert.match(tag, /aria-controls="[^"]+"/);
  }
  assert.equal((html.match(/role="tab"/g) || []).length, 4);
  assert.equal((html.match(/role="tabpanel"/g) || []).length, 4);
  assert.match(html, /role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="helpTitle"/);
  for (const match of html.matchAll(/<label[^>]*for="([^"]+)"/g)) assert.ok(html.includes(`id="${match[1]}"`));
  for (const tag of html.match(/<a\b[^>]*target="_blank"[^>]*>/g)) assert.match(tag, /rel="noopener noreferrer"/);
  for (const tag of html.match(/<textarea\b[^>]*>/g)) assert.match(tag, /maxlength="500"/);
  for (const file of fs.readdirSync(path.join(root, 'js'))) {
    assert.doesNotMatch(read(`js/${file}`), /\.style\.|onclick/);
  }
});

test('all cipher UIs call the shared core without independent rail arithmetic', () => {
  for (const file of ['encrypt', 'decrypt', 'lab']) {
    const source = read(`js/${file}.js`);
    assert.match(source, /RailfenceCore\.(encrypt|decrypt)/);
    assert.doesNotMatch(source, /index = \(index \+ 1\) % railCount|direction = -1/);
  }
});

test('rendering never parses HTML and the unreachable renderer is removed', () => {
  for (const file of fs.readdirSync(path.join(root, 'js'))) {
    assert.doesNotMatch(read(`js/${file}`), /innerHTML|insertAdjacentHTML|html2canvas|document\.write/);
  }
});

test('A-3 sample ciphertext literals are exact', () => {
  const source = read('js/decrypt.js').match(/const decryptSampleTexts = (\{[\s\S]*?\});/)[1];
  const samples = vm.runInNewContext(`(${source})`);
  assert.equal(samples[1], 'Hl r!eowll,od');
  assert.equal(samples[2], 'アゴク\u3000ハキグ\u3000ウスゴジヨマニチシゴ\u3000ロニコエシニュウ');
});

test('printing retains translated input, rails, method, intermediate text, and result', () => {
  for (const [file, inputKey, intermediate, result] of [
    ['encrypt.js', 'message.23', 'intermediateText', 'cipherResult'],
    ['decrypt.js', 'message.40', 'decryptIntermediateText', 'plainResult']
  ]) {
    const source = fs.readFileSync(path.join(root, 'js', file), 'utf8');
    const printing = source.slice(source.lastIndexOf('function print'));
    for (const key of [inputKey, 'message.24', 'message.27']) assert.ok(printing.includes("i18n.t('" + key + "'"));
    assert.ok(printing.includes(intermediate));
    assert.ok(printing.includes(result));
  }
});

test('extended Lab controls and safe frequency link are present', () => {
  for (const id of ['labMethods', 'labWithOffsets', 'transpositionCheck', 'transpositionResult']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  const lab = read('js/lab.js');
  assert.match(lab, /RailfenceCore\.bruteForce/);
  assert.match(lab, /RailfenceCore\.transpositionCheck/);
  assert.match(lab, /rel = 'noopener noreferrer'/);
  assert.doesNotMatch(lab, /calculateReadabilityScore|indexOf\(char\)/);
});

test('頻度分析（Day009）へは「#」より後ろで渡し、favicon を data: で指定する', () => {
  const lab = fs.readFileSync(path.join(root, 'js', 'lab.js'), 'utf8');
  assert.ok(lab.includes("'https://ipusiron.github.io/frequency-analyzer/#text=' + encodeURIComponent(cipher)"));
  assert.ok(!lab.includes('?text='));
  assert.ok(fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes('<link rel="icon" href="data:," />'));
});

test('both PNG exports keep every cell inside the canvas at 500 columns and six rails', () => {
  const drawn = [];
  const canvas = {
    getContext: () => ({
      fillRect() {}, fillText() {},
      strokeRect(x, y, w, h) {
        assert.ok(x >= 0 && y >= 0 && x + w <= canvas.width && y + h <= canvas.height);
        drawn.push(x + ',' + y);
      }
    }),
    toDataURL() { return 'data:image/png;base64,'; }
  };
  const cells = Array.from({ length: 500 }, () => ({ classList: { contains: () => false } }));
  const rows = Array.from({ length: 6 }, () => ({ querySelector: () => ({ textContent: 'Rail' }), querySelectorAll: () => cells }));
  const document = {
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => ({ querySelectorAll: () => rows }),
    createElement: tag => tag === 'canvas' ? canvas : { click() {} }
  };
  const ctx = vm.createContext({ document, i18n: { t: key => key } });
  for (const file of ['common', 'encrypt', 'decrypt']) vm.runInContext(read('js/' + file + '.js'), ctx);
  ctx.showToast = () => {};
  for (const save of [ctx.exportAsImage, ctx.exportDecryptAsImage]) {
    drawn.length = 0;
    save();
    assert.equal(new Set(drawn).size, 3000);
  }
});

test('clearing the display also stops playback and drops the previous grid', () => {
  const stopped = [];
  const document = {
    addEventListener() {}, querySelectorAll: () => [],
    getElementById: () => ({ replaceChildren() {}, classList: { add() {} } })
  };
  const ctx = vm.createContext({ document, clearInterval: id => stopped.push(id) });
  for (const file of ['common', 'encrypt', 'decrypt']) vm.runInContext(read('js/' + file + '.js'), ctx);
  for (const [id, clear] of [['animationState', ctx.clearEncryptionDisplay], ['decryptAnimationState', ctx.clearDecryptionDisplay]]) {
    const state = vm.runInContext(id, ctx);
    Object.assign(state, { intervalId: 4, currentStep: 3, isPlaying: true, sequence: ['x'], railMatrix: [['x']] });
    clear();
    assert.equal(stopped.pop(), 4);
    assert.equal(state.isPlaying, false);
    assert.equal(state.currentStep, 0);
    assert.equal(state.sequence.length, 0);
    assert.equal(state.railMatrix, null);
  }
});

test('changing lab settings discards the queued calculation and translated results', () => {
  const nodes = {};
  const get = id => nodes[id] ??= {
    value: '', addEventListener(type, fn) { this[type] = fn; }, replaceChildren(...items) { this.items = items; }
  };
  const timers = new Set();
  const ctx = vm.createContext({
    document: { getElementById: get, addEventListener(type, fn) { if (type === 'DOMContentLoaded') fn(); } },
    setTimeout: fn => { timers.add(fn); return fn; }, clearTimeout: fn => timers.delete(fn),
    uiNode: () => ({}), i18n: { t: key => key }
  });
  vm.runInContext(read('js/lab.js'), ctx);
  get('labCiphertext').value = 'ABC';
  get('labRailRange').value = '2-6';
  for (const id of ['labMethods', 'labRailRange', 'labWithOffsets']) {
    ctx.performBruteForce();
    assert.equal(timers.size, 1);
    vm.runInContext('lastBruteForceResults = [1]', ctx);
    get(id).change();
    assert.equal(timers.size, 0);
    assert.equal(vm.runInContext('lastBruteForceResults', ctx), null);
    assert.equal(get('bruteForceResults').items.length, 0);
  }
  vm.runInContext('lastStatisticsResults = [1]', ctx);
  get('labPlaintext').input({ target: { value: 'new' } });
  assert.equal(vm.runInContext('lastStatisticsResults', ctx), null);
  assert.equal(get('statisticsResults').items.length, 0);
});
