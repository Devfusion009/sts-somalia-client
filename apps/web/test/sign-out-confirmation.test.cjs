const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const react = require('react');

function mount() {
  let request = null;
  let context;
  const pendingActions = [];
  const exports = {};
  const stub = () => null;
  const mockedRequire = name => {
    if (name === 'react') return { ...react,
      createContext: () => (context = { Provider: stub }),
      useContext: () => value => { request = value; },
      useState: () => [request, value => { request = value; }],
      useTransition: () => [false, callback => pendingActions.push(callback())],
    };
    if (name.includes('/ui/dialog')) return Object.fromEntries(['Dialog','DialogContent','DialogHeader','DialogTitle','DialogFooter'].map(k => [k, stub]));
    if (name.includes('/ui/button')) return { Button: stub };
    if (name === 'next/navigation') return { unstable_rethrow: error => { if (error.message === 'NEXT_REDIRECT') throw error; } };
    if (name === 'sonner') return { toast: { error() {} } };
    return require(name);
  };
  new Function('require', 'exports', ts.transpileModule(fs.readFileSync('apps/web/src/components/portal/sign-out-confirmation.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText)(mockedRequire, exports);
  const render = () => exports.SignOutConfirmationProvider({ children: null });
  const text = node => typeof node === 'string' ? node : Array.isArray(node) ? node.map(text).join('') : text(node?.props?.children ?? []);
  function find(node, label) {
    if (Array.isArray(node)) return node.map(n => find(n, label)).find(Boolean);
    if (!node?.props) return null;
    if (node.props.onClick && text(node) === label) return node;
    return find(node.props.children, label);
  }
  return { render, form: props => exports.SignOutForm(props), request: () => request,
    click: label => { const button = find(render(), label); assert.ok(button, label); button.props.onClick(); },
    flush: () => Promise.all(pendingActions) };
}

test('sign out requires confirmation and cancel preserves the session', async () => {
  const ui = mount(); let calls = 0; let prevented = false;
  const action = async () => { calls++; };
  const form = ui.form({ action, everywhere: false, children: null });
  form.props.onSubmit({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(calls, 0);
  ui.click('Cancel');
  assert.equal(ui.request(), null);
  assert.equal(calls, 0);
  form.props.onSubmit({ preventDefault() {} });
  ui.click('Sign out');
  await ui.flush();
  assert.equal(calls, 1);
});
test('global sign out calls its own action only after confirmation', async () => {
  const ui = mount(); let calls = 0;
  ui.form({ action: async () => { calls++; }, everywhere: true }).props.onSubmit({ preventDefault() {} });
  assert.equal(calls, 0);
  ui.click('Sign out of all devices');
  await ui.flush();
  assert.equal(calls, 1);
});
