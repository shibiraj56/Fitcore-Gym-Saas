import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const distAssets = path.join(rootDir, 'dist', 'assets');
const cssFiles = fs.readdirSync(distAssets).filter(f => f.endsWith('.css'));
const cssContent = fs.readFileSync(path.join(distAssets, cssFiles[0]), 'utf8');

const scenarios = [
  {
    name: 'Standard Young Fitness (Full details, GSTIN, UPI)',
    gym: {
      name: 'Young Fitness',
      tagline: 'High Performance Strength & Conditioning',
      address: 'Plot 42, Hitech City Main Road, Madhapur',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500081',
      phone: '+91 98765 43210',
      email: 'contact@youngfitness.in',
      taxNumber: '36AABCU9603R1ZM',
    },
    payment: {
      receiptNumber: 'REC-YF-2026-0042',
      date: '2026-10-25',
      memberName: 'Rahul Sharma',
      memberNumber: 'YF-1001',
      planName: 'Pro Annual Athlete Membership',
      notes: '12 months full facility access + personal fitness assessment',
      amount: 24000,
      paymentMethod: 'upi',
      status: 'paid',
      transactionReference: 'UPI/20261025/99881122',
      recordedBy: 'Vikramaditya Rao',
    },
  },
  {
    name: 'Minimal Gym (No GSTIN, No Tagline, Cash Payment, No Txn Ref)',
    gym: {
      name: 'Young Zone Fitness Studio',
      address: 'Road No. 36, Jubilee Hills',
      city: 'Hyderabad',
      phone: '+91 98765 12345',
    },
    payment: {
      receiptNumber: 'REC-YZF-2026-0015',
      date: '2026-10-25',
      memberName: 'Ananya Reddy',
      memberNumber: 'YZF-1042',
      planName: 'Monthly Unlimited CrossFit',
      amount: 4500,
      paymentMethod: 'cash',
      status: 'paid',
      recordedBy: 'Reception',
    },
  },
];

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

console.log('====================================================');
console.log('TESTING MULTIPLE INVOICE PRINT SCENARIOS');
console.log('====================================================');

for (let i = 0; i < scenarios.length; i++) {
  const sc = scenarios[i];
  console.log(`\nEvaluating Scenario ${i + 1}: ${sc.name}`);

  const fullAddress = [sc.gym.address, sc.gym.city, sc.gym.state, sc.gym.pincode]
    .filter(Boolean)
    .join(', ');
  const contactParts = [];
  if (sc.gym.phone) contactParts.push(`Phone: ${sc.gym.phone}`);
  if (sc.gym.email) contactParts.push(`Email: ${sc.gym.email}`);
  const contactLine = contactParts.join('  •  ');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>${cssContent}</style>
</head>
<body class="printing-receipt">
  <div id="root">
    <div style="height: 1000px; background: #000;">Web app that must be hidden</div>
  </div>
  <div id="fitcore-print-invoice" class="fitcore-print-only">
    <div class="bg-white text-slate-900 font-sans leading-relaxed w-full max-w-[186mm] mx-auto p-0">
      <div class="fitcore-print-section pb-4 border-b-2 border-slate-800 flex items-start justify-between gap-4">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 mb-1">
            <span class="text-[10px] font-black tracking-widest uppercase bg-slate-900 text-white px-2 py-0.5 rounded">SR CODE LABS</span>
            <span class="text-[10px] text-slate-500 font-semibold tracking-wide uppercase">FitCore Gym SaaS Platform</span>
          </div>
          <h2 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">${sc.gym.name}</h2>
          ${sc.gym.tagline ? `<p class="text-xs text-slate-600 italic mt-0.5">${sc.gym.tagline}</p>` : ''}
          ${fullAddress ? `<p class="text-xs text-slate-600 mt-1">${fullAddress}</p>` : ''}
          ${contactLine ? `<p class="text-xs text-slate-600 mt-0.5">${contactLine}</p>` : ''}
          ${sc.gym.taxNumber ? `<p class="text-xs font-mono font-bold text-slate-800 mt-1">GSTIN: <span class="font-semibold">${sc.gym.taxNumber}</span></p>` : ''}
        </div>
        <div class="text-right flex-shrink-0">
          <h1 class="text-lg sm:text-xl font-black text-slate-900 uppercase tracking-wider">PAYMENT RECEIPT</h1>
          <div class="inline-block mt-1 px-2.5 py-0.5 rounded border border-emerald-600 bg-emerald-50 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider">PAID / SETTLED</div>
          <p class="text-xs font-mono font-bold text-slate-900 mt-2">No: ${sc.payment.receiptNumber}</p>
          <p class="text-xs text-slate-600 mt-0.5">Date: ${sc.payment.date}</p>
        </div>
      </div>

      <div class="fitcore-print-section py-4 border-b border-slate-200 grid grid-cols-2 gap-6 text-xs">
        <div>
          <p class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Billed To (Member)</p>
          <p class="text-sm font-bold text-slate-900 mt-1">${sc.payment.memberName}</p>
          <p class="text-xs font-mono text-slate-600 mt-0.5">Member ID: ${sc.payment.memberNumber}</p>
        </div>
        <div class="text-right">
          <p class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Payment Details</p>
          <p class="text-xs font-bold text-slate-800 mt-1">Mode: ${sc.payment.paymentMethod.toUpperCase()}</p>
          ${sc.payment.transactionReference ? `<p class="text-xs font-mono text-slate-600 mt-0.5">Txn Ref: ${sc.payment.transactionReference}</p>` : ''}
          ${sc.payment.recordedBy ? `<p class="text-xs text-slate-500 mt-0.5">Received By: ${sc.payment.recordedBy}</p>` : ''}
        </div>
      </div>

      <div class="fitcore-print-section my-4">
        <table class="w-full text-left text-xs border border-slate-200 border-collapse">
          <thead>
            <tr class="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
              <th class="py-2.5 px-3 w-12 text-center border-r border-slate-200">#</th>
              <th class="py-2.5 px-3 border-r border-slate-200">Description / Package</th>
              <th class="py-2.5 px-3 text-right">Amount (INR)</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-slate-200">
              <td class="py-3 px-3 text-center font-mono text-slate-500 border-r border-slate-200 align-top">1</td>
              <td class="py-3 px-3 border-r border-slate-200">
                <p class="font-bold text-slate-900">${sc.payment.planName}</p>
                ${sc.payment.notes ? `<p class="text-[11px] text-slate-600 mt-0.5 italic">Note: ${sc.payment.notes}</p>` : ''}
              </td>
              <td class="py-3 px-3 text-right font-mono font-bold text-slate-900 align-top">₹${sc.payment.amount.toLocaleString('en-IN')}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-b border-slate-200 bg-slate-50/50">
              <td colspan="2" class="py-2 px-3 text-right font-semibold text-slate-700 border-r border-slate-200">Subtotal:</td>
              <td class="py-2 px-3 text-right font-mono font-semibold text-slate-800">₹${sc.payment.amount.toLocaleString('en-IN')}</td>
            </tr>
            <tr class="bg-slate-100/80 font-bold border-t-2 border-slate-800">
              <td colspan="2" class="py-2.5 px-3 text-right text-xs uppercase tracking-wide text-slate-900 border-r border-slate-200">Total Amount Settled:</td>
              <td class="py-2.5 px-3 text-right font-mono text-sm text-slate-900">₹${sc.payment.amount.toLocaleString('en-IN')}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="fitcore-print-section pt-4 border-t border-slate-200 flex items-end justify-between gap-6 text-xs mt-6">
        <div class="max-w-sm text-slate-500 space-y-1">
          <p class="text-[11px] font-semibold text-slate-700">Thank you for choosing ${sc.gym.name}! Keep fit & healthy.</p>
          <p class="text-[10px] text-slate-400 leading-tight">This is a computer-generated receipt for gym services. Subscriptions are non-transferable and subject to facility guidelines.</p>
        </div>
        <div class="text-center flex-shrink-0">
          <div class="w-44 border-b border-slate-400 mb-1"></div>
          <p class="text-[11px] font-bold text-slate-800 uppercase tracking-wider">Authorized Signatory</p>
          <p class="text-[10px] text-slate-500">${sc.gym.name}</p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const htmlPath = path.join(rootDir, 'dist', `test-scenario-${i + 1}.html`);
  const pdfPath = path.join(rootDir, 'dist', `test-scenario-${i + 1}.pdf`);
  fs.writeFileSync(htmlPath, html, 'utf8');

  const tempDir = path.join(os.tmpdir(), `edge-profile-sc-${i + 1}-${Date.now()}`);
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-pdf-header-footer',
    `--user-data-dir=${tempDir}`,
    `--print-to-pdf=${pdfPath}`,
    'file:///' + htmlPath.replace(/\\/g, '/'),
  ];

  spawnSync(edgePath, args, { encoding: 'utf8', timeout: 15000 });

  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {}

  const pdfBuf = fs.readFileSync(pdfPath);
  const pdfStr = pdfBuf.toString('binary');
  const pages = (pdfStr.match(/\/Type\s*\/Page\b/g) || []).length;
  console.log(`  Output: ${path.basename(pdfPath)} (${(pdfBuf.length / 1024).toFixed(1)} KB)`);
  console.log(`  Page count: ${pages}`);

  if (pages !== 1) {
    console.error(`  FAIL: Expected 1 page, got ${pages}`);
    process.exit(1);
  } else {
    console.log(`  ✔ PASS: Exactly 1 page.`);
  }
}

console.log('\n====================================================');
console.log('ALL INVOICE PRINT SCENARIOS PASSED WITH EXACTLY 1 PAGE!');
console.log('====================================================');
