const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

function loadRoute({ issued = false, denied = false } = {}) {
  const loaded = { exports: {} };
  const calls = [];
  const js = ts.transpileModule(fs.readFileSync('apps/web/src/app/api/invoices/[orderId]/route.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  class NextResponse extends Response {
    static redirect(url) { return new NextResponse(null, { status: 307, headers: { Location: url } }); }
  }
  const dependencies = {
    'next/server': { NextResponse },
    '@/lib/auth/session': { requireUser: async () => { if (denied) throw new Error('Unauthenticated'); } },
    '@/modules/invoicing/actions': {
      getInvoicePdfUrl: async (...args) => { calls.push(args); return issued ? 'https://storage.example/invoice.pdf?download=invoice.pdf' : null; },
      renderProformaInvoice: async () => ({ buffer: Buffer.from('%PDF-proforma'), orderNumber: 'STS-123' }),
    },
  };
  new Function('require', 'module', 'exports', js)((id) => dependencies[id], loaded, loaded.exports);
  return { GET: loaded.exports.GET, calls };
}

const params = { params: Promise.resolve({ orderId: 'order-123' }) };

test('unpaid invoice downloads as a named PDF attachment', async () => {
  const { GET } = loadRoute();
  const response = await GET(new Request('http://localhost/api/invoices/order-123?download=1'), params);
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="STS-proforma-STS-123.pdf"');
  assert.equal(response.headers.get('content-type'), 'application/pdf');
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(await response.text(), '%PDF-proforma');
});

test('existing preview links retain inline display', async () => {
  const { GET } = loadRoute();
  const response = await GET(new Request('http://localhost/api/invoices/order-123'), params);
  assert.match(response.headers.get('content-disposition'), /^inline;/);
});

test('issued invoice requests forward download mode to signed storage URLs', async () => {
  const { GET, calls } = loadRoute({ issued: true });
  const response = await GET(new Request('http://localhost/api/invoices/order-123?download=1'), params);
  assert.deepEqual(calls, [['order-123', true]]);
  assert.equal(response.status, 307);
  assert.match(response.headers.get('location'), /download=invoice.pdf/);
});

test('authentication is required before any invoice lookup', async () => {
  const { GET, calls } = loadRoute({ denied: true });
  await assert.rejects(GET(new Request('http://localhost/api/invoices/order-123?download=1'), params), /Unauthenticated/);
  assert.deepEqual(calls, []);
});
