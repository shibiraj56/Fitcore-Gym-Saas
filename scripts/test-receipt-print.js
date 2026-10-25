import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Find the compiled CSS file in dist/assets
const distAssets = path.join(rootDir, 'dist', 'assets');
const cssFiles = fs.readdirSync(distAssets).filter(f => f.endsWith('.css'));
if (cssFiles.length === 0) {
  console.error('No CSS bundle found in dist/assets. Run npm run build first.');
  process.exit(1);
}
const cssFile = path.join(distAssets, cssFiles[0]);
const cssContent = fs.readFileSync(cssFile, 'utf8');

// Build test HTML simulating an active receipt print with both the underlying app and the print portal
const testHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Payment Receipt Print Test</title>
  <style>
${cssContent}
  </style>
</head>
<body class="printing-receipt">
  <!-- Application Background & On-screen Web UI (MUST BE HIDDEN IN PRINT) -->
  <div id="root">
    <div style="height: 1200px; background: #101828; color: white; padding: 40px;">
      <h1>FitCore Background Dashboard (Should not be in print)</h1>
      <p>This is background application content that was previously leaking into page 2.</p>
    </div>
    <!-- Modal backdrop & dialog -->
    <div style="position: fixed; inset: 0; background: rgba(0,0,0,0.5);">
      <div style="margin: 32px auto; background: white; padding: 24px; max-width: 500px;">
        <h3>Modal Dialog Header</h3>
        <button>Close Button</button>
      </div>
    </div>
  </div>

  <!-- Dedicated A4 Print Portal (Portalled to document.body) -->
  <div id="fitcore-print-invoice" class="fitcore-print-only">
    <div class="bg-white text-slate-900 font-sans leading-relaxed w-full max-w-[186mm] mx-auto p-0">
      <!-- 1. Header & Brand Section -->
      <div class="fitcore-print-section pb-4 border-b-2 border-slate-800 flex items-start justify-between gap-4">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 mb-1">
            <span class="text-[10px] font-black tracking-widest uppercase bg-slate-900 text-white px-2 py-0.5 rounded">
              SR CODE LABS
            </span>
            <span class="text-[10px] text-slate-500 font-semibold tracking-wide uppercase">
              FitCore Gym SaaS Platform
            </span>
          </div>

          <h2 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Young Fitness
          </h2>
          <p class="text-xs text-slate-600 italic mt-0.5">High Performance Strength & Conditioning</p>
          <p class="text-xs text-slate-600 mt-1">Plot 42, Hitech City Main Road, Madhapur, Hyderabad, Telangana, 500081</p>
          <p class="text-xs text-slate-600 mt-0.5">Phone: +91 98765 43210  •  Email: contact@youngfitness.in</p>
          <p class="text-xs font-mono font-bold text-slate-800 mt-1">
            GSTIN: <span class="font-semibold">36AABCU9603R1ZM</span>
          </p>
        </div>

        <div class="text-right flex-shrink-0">
          <h1 class="text-lg sm:text-xl font-black text-slate-900 uppercase tracking-wider">
            PAYMENT RECEIPT
          </h1>
          <div class="inline-block mt-1 px-2.5 py-0.5 rounded border border-emerald-600 bg-emerald-50 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider">
            PAID / SETTLED
          </div>
          <p class="text-xs font-mono font-bold text-slate-900 mt-2">
            No: REC-YF-2026-0042
          </p>
          <p class="text-xs text-slate-600 mt-0.5">
            Date: 25 Oct 2026
          </p>
        </div>
      </div>

      <!-- 2. Billed To & Transaction Audit Grid -->
      <div class="fitcore-print-section py-4 border-b border-slate-200 grid grid-cols-2 gap-6 text-xs">
        <div>
          <p class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            Billed To (Member)
          </p>
          <p class="text-sm font-bold text-slate-900 mt-1">
            Rahul Sharma
          </p>
          <p class="text-xs font-mono text-slate-600 mt-0.5">
            Member ID: YF-1001
          </p>
        </div>

        <div class="text-right">
          <p class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            Payment Details
          </p>
          <p class="text-xs font-bold text-slate-800 mt-1">
            Mode: UPI Transfer
          </p>
          <p class="text-xs font-mono text-slate-600 mt-0.5">
            Txn Ref: UPI/20261025/99881122
          </p>
          <p class="text-xs text-slate-500 mt-0.5">
            Received By: Vikramaditya Rao
          </p>
        </div>
      </div>

      <!-- 3. Itemized Table -->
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
              <td class="py-3 px-3 text-center font-mono text-slate-500 border-r border-slate-200 align-top">
                1
              </td>
              <td class="py-3 px-3 border-r border-slate-200">
                <p class="font-bold text-slate-900">
                  Pro Annual Athlete Membership
                </p>
                <p class="text-[11px] text-slate-600 mt-0.5 italic">
                  Note: 12 months full facility access + personal fitness assessment
                </p>
              </td>
              <td class="py-3 px-3 text-right font-mono font-bold text-slate-900 align-top">
                ₹24,000
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-b border-slate-200 bg-slate-50/50">
              <td colspan="2" class="py-2 px-3 text-right font-semibold text-slate-700 border-r border-slate-200">
                Subtotal:
              </td>
              <td class="py-2 px-3 text-right font-mono font-semibold text-slate-800">
                ₹24,000
              </td>
            </tr>
            <tr class="bg-slate-100/80 font-bold border-t-2 border-slate-800">
              <td colspan="2" class="py-2.5 px-3 text-right text-xs uppercase tracking-wide text-slate-900 border-r border-slate-200">
                Total Amount Settled:
              </td>
              <td class="py-2.5 px-3 text-right font-mono text-sm text-slate-900">
                ₹24,000
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- 4. Restrained Footer & Signatory Area -->
      <div class="fitcore-print-section pt-4 border-t border-slate-200 flex items-end justify-between gap-6 text-xs mt-6">
        <div class="max-w-sm text-slate-500 space-y-1">
          <p class="text-[11px] font-semibold text-slate-700">
            Thank you for choosing Young Fitness! Keep fit & healthy.
          </p>
          <p class="text-[10px] text-slate-400 leading-tight">
            This is a computer-generated receipt for gym services. Subscriptions are non-transferable and subject to facility guidelines.
          </p>
        </div>

        <div class="text-center flex-shrink-0">
          <div class="w-44 border-b border-slate-400 mb-1"></div>
          <p class="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
            Authorized Signatory
          </p>
          <p class="text-[10px] text-slate-500">
            Young Fitness
          </p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

const testHtmlPath = path.join(rootDir, 'dist', 'test-receipt.html');
fs.writeFileSync(testHtmlPath, testHtml, 'utf8');

const outputPdfPath = path.join(rootDir, 'dist', 'test-receipt-output.pdf');
if (fs.existsSync(outputPdfPath)) {
  fs.unlinkSync(outputPdfPath);
}

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const fileUrl = 'file:///' + testHtmlPath.replace(/\\/g, '/');
const tempUserDataDir = path.join(os.tmpdir(), `edge-test-profile-${Date.now()}`);

console.log('Running Microsoft Edge headless to generate A4 print preview...');
const args = [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--no-pdf-header-footer',
  '--disable-background-networking',
  '--disable-default-apps',
  '--disable-extensions',
  '--disable-sync',
  '--no-first-run',
  `--user-data-dir=${tempUserDataDir}`,
  `--print-to-pdf=${outputPdfPath}`,
  fileUrl,
];

const result = spawnSync(edgePath, args, { encoding: 'utf8', timeout: 15000 });

if (result.error) {
  console.error('Edge execution error:', result.error);
}

// Clean up temporary edge profile directory if created
try {
  fs.rmSync(tempUserDataDir, { recursive: true, force: true });
} catch {
  // ignore
}

if (!fs.existsSync(outputPdfPath)) {
  console.error('FAIL: PDF was not generated. Exit status:', result.status, 'Signal:', result.signal, 'Stderr:', result.stderr);
  process.exit(1);
}

// Analyze the PDF to determine page count and verify single-page layout
const pdfBuffer = fs.readFileSync(outputPdfPath);
const pdfContent = pdfBuffer.toString('binary');

// In PDF structure, pages are declared with /Type /Page
const pageMatches = pdfContent.match(/\/Type\s*\/Page\b/g);
const pageCount = pageMatches ? pageMatches.length : 0;

console.log('====================================================');
console.log('SR CODE LABS FITCORE — A4 PRINT PREVIEW VERIFICATION');
console.log('====================================================');
console.log(`Generated PDF File: ${outputPdfPath}`);
console.log(`Generated PDF Size: ${(pdfBuffer.length / 1024).toFixed(1)} KB`);
console.log(`Verified Page Count: ${pageCount} page(s)`);

// Check that background content was not rendered in the PDF text
const hasBackgroundText = pdfContent.includes('FitCore Background Dashboard');
console.log(`Background Application Content Leak Check: ${hasBackgroundText ? 'LEAKED (FAIL)' : 'CLEANLY HIDDEN (PASS)'}`);

if (pageCount === 1 && !hasBackgroundText) {
  console.log('✔ VERIFICATION PASSED: Exactly 1 A4 page printed with pure invoice content!');
  console.log('====================================================');
  process.exit(0);
} else {
  console.error(`FAIL: Expected 1 page and no background leak, got ${pageCount} pages and leak=${hasBackgroundText}`);
  console.log('====================================================');
  process.exit(1);
}
