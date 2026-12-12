import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';

const root = resolve(__dirname, '../..');
const webRequire = createRequire(resolve(root, 'packages/web/package.json'));
const ts = webRequire('typescript') as typeof import('typescript');

function transpile(source: string) {
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
}

function readablePdfStreams(pdf: Buffer) {
  const source = pdf.toString('latin1');
  const chunks = [source];
  for (const match of source.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    try {
      chunks.push(inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1'));
    } catch {
      // Images and other non-zlib streams are not needed for these text assertions.
    }
  }
  return chunks.join('\n').replace(/\\([()\\])/g, '$1');
}

test('browser invoice PDF supports light multipage zero-GST and normal GST layouts', async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await page.goto('about:blank');
  await page.addScriptTag({ path: resolve(root, 'packages/web/node_modules/jspdf/dist/jspdf.umd.min.js') });
  await page.addScriptTag({ path: resolve(root, 'packages/web/node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js') });

  const [utilsSource, pdfSource] = await Promise.all([
    readFile(resolve(root, 'packages/web/src/lib/utils.ts'), 'utf8'),
    readFile(resolve(root, 'packages/web/src/lib/pdf.ts'), 'utf8'),
  ]);
  await page.evaluate(({ utilsCode, pdfCode }) => {
    const utilsModule = { exports: {} as Record<string, unknown> };
    const utilsRequire = (id: string) => {
      if (id === 'clsx') return { clsx: () => '' };
      throw new Error(`Unexpected utils dependency: ${id}`);
    };
    new Function('require', 'module', 'exports', utilsCode)(utilsRequire, utilsModule, utilsModule.exports);

    const pdfModule = { exports: {} as Record<string, unknown> };
    const pdfRequire = (id: string) => {
      if (id === 'jspdf') return (window as any).jspdf;
      if (id === 'jspdf-autotable') return { autoTable: (window as any).autoTable };
      if (id === './utils') return utilsModule.exports;
      if (id === './api') return { API_URL: 'http://localhost:4000/api' };
      throw new Error(`Unexpected PDF dependency: ${id}`);
    };
    new Function('require', 'module', 'exports', pdfCode)(pdfRequire, pdfModule, pdfModule.exports);
    (window as any).InvoicePdf = pdfModule.exports;
  }, { utilsCode: transpile(utilsSource), pdfCode: transpile(pdfSource) });

  const shop = {
    id: 'pdf-shop',
    name: 'Power Point Electricals & Industrial Switchgear Solutions With A Very Long Registered Shop Name',
    legalName: 'Power Point Electricals Private Limited · Wholesale and Retail Division',
    address: 'Unit 27, Ground Floor, A Considerably Long Industrial Estate Address Designed To Wrap Without Entering The Invoice Metadata Area',
    city: 'Mumbai', state: 'Maharashtra', stateCode: '27', pincode: '400001',
    gstin: '27AAAAA0000A1Z5', pan: 'AAAAA0000A', phone: '+91 98765 43210', email: 'billing@powerpoint.example',
    logoUrl: '/slow-invoice-logo.png', invoiceFooter: 'Goods once sold are subject to the standard warranty terms.',
    bankName: 'A Very Long Cooperative Bank Name For Wrapping', bankAccountName: 'Power Point Electricals Private Limited Current Account',
    bankAccountNumber: '12345678901234567890', bankIfsc: 'ABCD0123456', bankBranch: 'Fort, Mumbai', upiId: 'powerpoint@exampleupi',
  };
  const customName = 'CustomZeroGst';
  const sale = {
    id: 'pdf-sale',
    invoiceNumber: 'INV-ZERO-2026-0001-WITH-A-LONG-NUMBER',
    invoiceDate: '2026-12-01T00:00:00.000Z', dueDate: '2026-12-15T00:00:00.000Z',
    customerId: 'pdf-customer',
    customer: {
      id: 'pdf-customer',
      name: 'A Customer With An Exceptionally Long Business Name That Must Wrap Cleanly Inside The Bill To Card',
      phone: '+91 91234 56789', email: 'accounts@customer.example', gstin: '27BBBBB0000B1Z6',
      address: 'A deliberately long customer address with warehouse, industrial area, landmark, and delivery instructions included for wrapping validation',
      city: 'Navi Mumbai', state: 'Maharashtra', stateCode: '27', pincode: '400703',
    },
    gstType: 'INTRA_STATE', paymentType: 'CREDIT', paymentMode: 'BANK_TRANSFER', status: 'COMPLETED',
    items: Array.from({ length: 38 }, (_, index) => ({
      id: `custom-${index}`, itemId: `custom-${index}`,
      name: `${customName} service without an Item relation ${index + 1} · Installation, calibration and preventive maintenance with a long description`,
      hsnCode: `9999${String(index + 1).padStart(2, '0')}`,
      unit: 'PCS', quantity: 1, rate: 100, discount: 0, gstRate: 0,
    })),
    subTotal: 3800, discount: 0, totalDiscount: 0, taxableAmount: 3800,
    cgst: 0, sgst: 0, igst: 0, totalGst: 0, roundOff: 0, totalAmount: 3800, grandTotal: 3800,
    paidAmount: 3800, balanceAmount: 0,
    notes: Array.from({ length: 18 }, (_, index) => `Note ${index + 1}: This optional invoice note remains readable and flows to another page instead of colliding with the bank card or footer.`).join('\n'),
  };

  await page.route('**/slow-invoice-logo.png', async (route) => {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 3_200));
    await route.fulfill({ status: 404 }).catch(() => undefined);
  });

  const generate = async (saleFixture: any, shopFixture: any) => {
    const result = await page.evaluate(async ({ saleData, shopData }) => {
      const doc = await (window as any).InvoicePdf.createInvoicePdf(saleData, shopData);
      return { data: doc.output('datauristring').split(',')[1], pages: doc.getNumberOfPages() };
    }, { saleData: saleFixture, shopData: shopFixture });
    expect(result.pages).toBeGreaterThan(0);
    const pdf = Buffer.from(result.data, 'base64');
    expect(pdf.length).toBeGreaterThan(1_000);
    return { pdf, pages: result.pages };
  };

  const zeroGst = await generate(sale, shop);
  expect(zeroGst.pages).toBeGreaterThanOrEqual(3);
  expect(zeroGst.pdf.length).toBeGreaterThan(5_000);
  const zeroContent = readablePdfStreams(zeroGst.pdf);
  expect(zeroContent).toContain('No GST / zero rated');
  expect(zeroContent).toContain(customName);
  expect(zeroContent).toContain('999901');
  expect(zeroContent).toContain('(0%)');
  expect(zeroContent).toContain('BANK DETAILS');
  expect(zeroContent).toContain('Authorised signature');
  expect(zeroContent).toContain('Computer generated invoice');
  expect(zeroContent).toContain('Goods once sold are subject to the standard warranty terms.');
  expect(zeroContent).toContain('Page 2 of');

  const taxedSale = {
    ...sale,
    invoiceNumber: 'INV-GST-2026-0001', notes: '', items: [{ itemId: 'taxed-line', name: 'Taxed electrical installation', hsnCode: '8536', unit: 'PCS', quantity: 1, rate: 100, discount: 0, gstRate: 18 }],
    subTotal: 100, taxableAmount: 100, cgst: 9, sgst: 9, igst: 0, totalGst: 18, totalAmount: 118, grandTotal: 118,
  };
  const taxedShop = { ...shop, logoUrl: undefined };
  const intra = readablePdfStreams((await generate({ ...taxedSale, gstType: 'INTRA_STATE' }, taxedShop)).pdf);
  expect(intra).toContain('CGST + SGST');
  expect(intra).toContain('(18%)');
  expect(intra).toContain('Rs. 9');
  expect(intra).not.toContain('No GST / zero rated');

  const inter = readablePdfStreams((await generate({ ...taxedSale, gstType: 'INTER_STATE', cgst: 0, sgst: 0, igst: 18 }, taxedShop)).pdf);
  expect(inter).toContain('(18%)');
  expect(inter).toContain('IGST');
  expect(inter).not.toContain('CGST + SGST');
  expect(inter).not.toContain('No GST / zero rated');
  expect(runtimeErrors).toEqual([]);
});
