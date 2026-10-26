/**
 * SR CODE LABS — GymStack Platform
 * Product Logo Replacement & Brand Assets Audit
 * 
 * Verifies:
 *  1. Asset Presence: Full logo, cropped symbol, wordmark, and favicon in public/
 *  2. Image Dimension Integrity: 1611x976 full logo, 816x540 symbol, 1110x260 wordmark
 *  3. GymStackLogo Component: Exports GymStackLogo & GymStackIcon with full, symbol, wordmark variants
 *  4. Asset Delivery: Real image assets referenced with object-contain & meaningful alt text
 *  5. Theme Harmony: Graphite + Violet design tokens (#0B0A10, #100F17, #8B5CF6, etc.)
 *  6. Login Screen: Features official full 3D neon logo
 *  7. Sidebar Navigation: Uses 3D neon symbol and supports collapsed mode
 *  8. Top Navigation & Mobile: Features neon symbol on mobile and system info
 *  9. Loading & Error Screens: Branded with official neon symbol
 * 10. Tenant White-Label Preservation: Tenant-specific logos remain untouched
 * 11. HTML Document Metadata: Favicon, description, and theme-color updated
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK — PRODUCT LOGO REPLACEMENT & BRAND ASSETS AUDIT');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log(`✔ [PASS] ${testName}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${testName}: ${err.message}`);
    failed++;
  }
}

// Helper to read PNG dimensions
function getPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

// -----------------------------------------------------------------------------
// 1. Asset Files Verification
// -----------------------------------------------------------------------------
runTest('1. Asset Presence: All brand logo assets exist in public/', () => {
  const fullLogoPath = path.resolve('public/gymstack-logo.png');
  const symbolPath = path.resolve('public/gymstack-symbol.png');
  const wordmarkPath = path.resolve('public/gymstack-wordmark.png');
  const faviconSvgPath = path.resolve('public/gymstack-favicon.svg');

  assert.ok(fs.existsSync(fullLogoPath), 'public/gymstack-logo.png must exist');
  assert.ok(fs.existsSync(symbolPath), 'public/gymstack-symbol.png must exist');
  assert.ok(fs.existsSync(wordmarkPath), 'public/gymstack-wordmark.png must exist');
  assert.ok(fs.existsSync(faviconSvgPath), 'public/gymstack-favicon.svg must exist');
});

runTest('2. Image Dimensions: Real image assets maintain high-resolution proportions', () => {
  const fullDim = getPngDimensions(path.resolve('public/gymstack-logo.png'));
  assert.strictEqual(fullDim.width, 1611, 'Full logo width must be 1611');
  assert.strictEqual(fullDim.height, 976, 'Full logo height must be 976');

  const symDim = getPngDimensions(path.resolve('public/gymstack-symbol.png'));
  assert.strictEqual(symDim.width, 816, 'Symbol width must be 816');
  assert.strictEqual(symDim.height, 540, 'Symbol height must be 540');

  const wmDim = getPngDimensions(path.resolve('public/gymstack-wordmark.png'));
  assert.strictEqual(wmDim.width, 1110, 'Wordmark width must be 1110');
  assert.strictEqual(wmDim.height, 260, 'Wordmark height must be 260');
});

// -----------------------------------------------------------------------------
// 2. GymStackLogo Component Contracts
// -----------------------------------------------------------------------------
const logoComponentSrc = fs.readFileSync(path.resolve('src/components/common/GymStackLogo.tsx'), 'utf8');

runTest('3. Component Architecture: Exports GymStackLogo and GymStackIcon', () => {
  assert.ok(logoComponentSrc.includes('export const GymStackLogo'), 'Must export GymStackLogo');
  assert.ok(logoComponentSrc.includes('export const GymStackIcon'), 'Must export GymStackIcon');
});

runTest('4. Variant Support: GymStackLogo supports full, symbol, and wordmark variants', () => {
  assert.ok(logoComponentSrc.includes("variant?: 'full' | 'symbol' | 'wordmark'"), 'Must define variant prop');
  assert.ok(logoComponentSrc.includes("variant === 'symbol'"), 'Must handle symbol variant');
  assert.ok(logoComponentSrc.includes("variant === 'full'"), 'Must handle full variant');
  assert.ok(logoComponentSrc.includes("variant === 'wordmark'"), 'Must handle wordmark variant');
  assert.ok(logoComponentSrc.includes('/gymstack-logo.png'), 'Full variant must reference /gymstack-logo.png');
  assert.ok(logoComponentSrc.includes('/gymstack-symbol.png'), 'Symbol variant must reference /gymstack-symbol.png');
  assert.ok(logoComponentSrc.includes('/gymstack-wordmark.png'), 'Wordmark variant must reference /gymstack-wordmark.png');
});

runTest('5. Accessibility & UX: Uses object-contain and meaningful alt text', () => {
  assert.ok(logoComponentSrc.includes('object-contain'), 'Images must use object-contain to prevent distortion');
  assert.ok(logoComponentSrc.includes('GymStack — Gym Management'), 'Must provide default alt text "GymStack — Gym Management"');
});

// -----------------------------------------------------------------------------
// 3. Application Placement Verification
// -----------------------------------------------------------------------------
const loginSrc = fs.readFileSync(path.resolve('src/pages/auth/Login.tsx'), 'utf8');
const sidebarSrc = fs.readFileSync(path.resolve('src/components/layout/Sidebar.tsx'), 'utf8');
const topNavSrc = fs.readFileSync(path.resolve('src/components/layout/TopNav.tsx'), 'utf8');
const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
const accessDeniedSrc = fs.readFileSync(path.resolve('src/pages/auth/AccessDenied.tsx'), 'utf8');
const indexHtmlSrc = fs.readFileSync(path.resolve('index.html'), 'utf8');

runTest('6. Login Page: Renders full official 3D neon logo', () => {
  assert.ok(loginSrc.includes('GymStackLogo'), 'Login must use GymStackLogo');
  assert.ok(loginSrc.includes("variant=\"full\""), 'Login must use variant="full"');
});

runTest('7. Sidebar: Uses 3D neon symbol and supports collapsed mode', () => {
  assert.ok(sidebarSrc.includes('GymStackIcon'), 'Sidebar must render GymStackIcon');
  assert.ok(sidebarSrc.includes('isCollapsed'), 'Sidebar must support collapsed mode');
  assert.ok(sidebarSrc.includes('GymStack — Gym Management'), 'Sidebar icon must provide alt text');
});

runTest('8. Top Navigation & Mobile: Renders neon symbol on mobile header & help info', () => {
  assert.ok(topNavSrc.includes('GymStackIcon'), 'TopNav must render GymStackIcon');
  assert.ok(topNavSrc.includes('md:hidden'), 'Must display on mobile view');
  assert.ok(topNavSrc.includes('GymStack Platform Info'), 'Must identify platform info');
});

runTest('9. Loading & Error Screens: Branded with official neon symbol', () => {
  assert.ok(appSrc.includes('GymStackIcon'), 'App.tsx loading screen must render GymStackIcon');
  assert.ok(appSrc.includes('Verifying tenant authorization'), 'Must keep loading copy');
  assert.ok(accessDeniedSrc.includes('GymStackLogo'), 'AccessDenied screen must render GymStackLogo');
});

runTest('10. Document Head & Favicon: index.html links to symbol & SVG with graphite theme-color', () => {
  assert.ok(indexHtmlSrc.includes('href="/gymstack-symbol.png"'), 'Must link to /gymstack-symbol.png');
  assert.ok(indexHtmlSrc.includes('href="/gymstack-favicon.svg"'), 'Must link to /gymstack-favicon.svg');
  assert.ok(indexHtmlSrc.includes('content="#0B0A10"'), 'Theme color must match #0B0A10');
  assert.ok(indexHtmlSrc.includes('GymStack — Gym Management Platform'), 'Page title must reflect GymStack');
});

// -----------------------------------------------------------------------------
// 4. Tenant White-Label Isolation (Safety)
// -----------------------------------------------------------------------------
const demoDataSrc = fs.readFileSync(path.resolve('src/data/demoData.ts'), 'utf8');
const receiptSrc = fs.readFileSync(path.resolve('src/pages/payments/ReceiptInvoice.tsx'), 'utf8');

runTest('11. Tenant Safety: Tenant-specific gym logos are NOT overwritten by product logo', () => {
  assert.ok(demoDataSrc.includes('YOUNG_FITNESS_LOGO'), 'Must preserve Young Fitness tenant logo');
  assert.ok(demoDataSrc.includes('YOUNG_ZONE_LOGO'), 'Must preserve Young Zone tenant logo');
  assert.ok(receiptSrc.includes('gym?.logoUrl'), 'Receipt must use tenant logo when available');
});

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`LOGO REPLACEMENT AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
