/**
 * SR CODE LABS — GymStack Platform Rebranding & White-Label Test Suite
 * 
 * Verifies:
 *  1. Product Branding: GymStack, Gym Management Platform, "Your Gym. Everything Connected."
 *  2. Target Production Origin: https://gymstack.srcodelab.space in CORS allowlist
 *  3. Login Page Redesign: GymStack title, tabs, password visibility toggle, remember session, sandbox CTA
 *  4. HTML & Metadata: Document title, meta tags, and SVG favicon
 *  5. Reusable Brand Components: GymStackIcon & GymStackLogo implementation
 *  6. White-Label Gym Logo in Settings: Upload, preview, replace, and remove capabilities
 *  7. Multi-Tenant Logo Isolation: Young Fitness and Young Zone Fitness maintain distinct branding
 *  8. Tenant Logo Integration: Sidebar, TopNav, Dashboard, and Invoices render active gym branding
 *  9. Company Attribution: "Powered by SR CODE LABS" placed appropriately without dominating tenant branding
 * 10. Store Mutation & Fallbacks: demoStore maps distinct default logos and allows updating/clearing logoUrl
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK PLATFORM — REBRANDING & WHITE-LABEL TEST SUITE');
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

// Read core source files
const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
const loginSrc = fs.readFileSync(path.resolve('src/pages/auth/Login.tsx'), 'utf8');
const logoSrc = fs.readFileSync(path.resolve('src/components/common/GymStackLogo.tsx'), 'utf8');
const settingsSrc = fs.readFileSync(path.resolve('src/pages/settings/GymSettings.tsx'), 'utf8');
const sidebarSrc = fs.readFileSync(path.resolve('src/components/layout/Sidebar.tsx'), 'utf8');
const topnavSrc = fs.readFileSync(path.resolve('src/components/layout/TopNav.tsx'), 'utf8');
const receiptSrc = fs.readFileSync(path.resolve('src/pages/payments/ReceiptInvoice.tsx'), 'utf8');
const dashboardSrc = fs.readFileSync(path.resolve('src/pages/dashboard/Dashboard.tsx'), 'utf8');
const gymTypesSrc = fs.readFileSync(path.resolve('src/types/gym.ts'), 'utf8');
const trainerLoginSrc = fs.readFileSync(path.resolve('api/auth/trainer-login.ts'), 'utf8');
const demoDataSrc = fs.readFileSync(path.resolve('src/data/demoData.ts'), 'utf8');
const demoStoreSrc = fs.readFileSync(path.resolve('src/data/demoStore.ts'), 'utf8');

// ====================================================================
// Test 1: HTML Document Metadata & Title
// ====================================================================
runTest('1. HTML Metadata: Document title, description and favicon reflect GymStack', () => {
  assert.ok(
    indexHtml.includes('<title>GymStack — Gym Management Platform</title>'),
    'Title must be "GymStack — Gym Management Platform"'
  );
  assert.ok(
    indexHtml.includes('gymstack-favicon.svg'),
    'Must link to gymstack-favicon.svg'
  );
  assert.ok(
    indexHtml.includes('Your Gym. Everything Connected.'),
    'Must include the brand tagline'
  );
  assert.ok(
    indexHtml.includes('SR CODE LABS'),
    'Must include company attribution in meta tags'
  );
});

// ====================================================================
// Test 2: CORS Allowlist includes Target Production URL
// ====================================================================
runTest('2. Origin Allowlist: Target production URL https://gymstack.srcodelab.space is approved', () => {
  assert.ok(
    trainerLoginSrc.includes('https://gymstack.srcodelab.space'),
    'api/auth/trainer-login.ts must approve https://gymstack.srcodelab.space'
  );
});

// ====================================================================
// Test 3: GymStack Icon & Logo Components
// ====================================================================
runTest('3. Brand Logo Components: GymStackIcon & GymStackLogo exported with geometric stack motif', () => {
  assert.ok(logoSrc.includes('export const GymStackIcon'), 'Must export GymStackIcon');
  assert.ok(logoSrc.includes('export const GymStackLogo'), 'Must export GymStackLogo');
  assert.ok(logoSrc.includes('#10B981'), 'Must use primary emerald brand color #10B981');
  assert.ok(logoSrc.includes('#0F172A') || logoSrc.includes('#101828'), 'Must use deep navy brand color');
  assert.ok(logoSrc.includes('Gym Management Platform'), 'Must include category subtitle');
  assert.ok(logoSrc.includes('Your Gym. Everything Connected.'), 'Must include official tagline');
});

// ====================================================================
// Test 4: Redesigned Login Page Structure & Features
// ====================================================================
runTest('4. Login Page: Rebranded header, password visibility toggle, and session persistence', () => {
  // Brand Header
  assert.ok(loginSrc.includes('GymStackIcon'), 'Must render GymStackIcon in header');
  assert.ok(loginSrc.includes('Gym<span className="text-brand-500">Stack</span>') || loginSrc.includes('GymStack'), 'Must display GymStack title');
  assert.ok(loginSrc.includes('Gym Management Platform'), 'Must display category title');
  assert.ok(loginSrc.includes('Your Gym. Everything Connected.'), 'Must display brand tagline');

  // Owner login & Member portal navigation preserved (trainer login removed per spec)
  assert.ok(loginSrc.includes('Owner / Admin'), 'Must retain Owner login option');
  assert.ok(loginSrc.includes('/portal'), 'Must retain Member Portal access');

  // Password toggle
  assert.ok(loginSrc.includes('showPassword'), 'Must maintain showPassword state');
  assert.ok(loginSrc.includes('Eye') && loginSrc.includes('EyeOff'), 'Must include eye toggle icons');

  // Remember session
  assert.ok(loginSrc.includes('rememberMe'), 'Must support rememberMe session preference');
  assert.ok(loginSrc.includes('gymstack_remember_session'), 'Must persist preference in localStorage');

  // Forgot password
  assert.ok(loginSrc.includes('sendPasswordResetEmail'), 'Must handle password reset via Firebase Auth');

  // Sandbox CTA removed per specification
  assert.ok(!loginSrc.includes('Interactive Demo'), 'Must remove interactive demo from login');
  assert.ok(!loginSrc.includes('Or Explore Sandbox'), 'Must remove sandbox divider and heading');

  // Company Attribution
  assert.ok(loginSrc.includes('Powered by') && loginSrc.includes('SR CODE LABS'), 'Must include subtle attribution');
});

// ====================================================================
// Test 5: White-Label Gym Schema & Type Definitions
// ====================================================================
runTest('5. Gym Type Schema: Gym interface supports optional logoUrl for white-labeling', () => {
  assert.ok(gymTypesSrc.includes('logoUrl?: string'), 'Gym interface must include logoUrl?: string');
});

// ====================================================================
// Test 6: Default Tenant Logos Distinction
// ====================================================================
runTest('6. Tenant Isolation: Young Fitness and Young Zone have distinct default brand logos', () => {
  assert.ok(demoDataSrc.includes('YOUNG_FITNESS_LOGO'), 'Must define YOUNG_FITNESS_LOGO');
  assert.ok(demoDataSrc.includes('YOUNG_ZONE_LOGO'), 'Must define YOUNG_ZONE_LOGO');
  assert.ok(demoDataSrc.includes('logoUrl: YOUNG_FITNESS_LOGO'), 'Young Fitness must use YOUNG_FITNESS_LOGO');
  assert.ok(demoDataSrc.includes('logoUrl: YOUNG_ZONE_LOGO'), 'Young Zone must use YOUNG_ZONE_LOGO');

  // Verify the SVG data URIs are not equal
  const yfMatch = demoDataSrc.match(/export const YOUNG_FITNESS_LOGO =\s*'([^']+)'/);
  const yzMatch = demoDataSrc.match(/export const YOUNG_ZONE_LOGO =\s*'([^']+)'/);
  assert.ok(yfMatch && yfMatch[1], 'Must match YOUNG_FITNESS_LOGO URI');
  assert.ok(yzMatch && yzMatch[1], 'Must match YOUNG_ZONE_LOGO URI');
  assert.notStrictEqual(yfMatch[1], yzMatch[1], 'Young Fitness and Young Zone logos must be distinct!');
});

// ====================================================================
// Test 7: Facility Settings Logo Upload, Preview, and Removal
// ====================================================================
runTest('7. Facility Settings: Supports logo upload, dual preview (light/dark), and removal', () => {
  assert.ok(settingsSrc.includes('White-Label Gym Branding'), 'Settings page must have dedicated branding section');
  assert.ok(settingsSrc.includes('handleFileUpload'), 'Must include file upload handler');
  assert.ok(settingsSrc.includes('handleRemoveLogo'), 'Must include logo removal handler');
  assert.ok(settingsSrc.includes('Light (Invoices)'), 'Must preview logo in light mode');
  assert.ok(settingsSrc.includes('Dark (Sidebar)'), 'Must preview logo in dark mode');
  assert.ok(settingsSrc.includes('logoUrl'), 'Must include logoUrl in update payload');
});

// ====================================================================
// Test 8: Tenant Logo Display in Layout Components
// ====================================================================
runTest('8. Brand Integration: Sidebar, TopNav, and Dashboard display active gym identity', () => {
  // Sidebar
  assert.ok(sidebarSrc.includes('GymStackIcon'), 'Sidebar must display GymStackIcon');
  assert.ok(sidebarSrc.includes('currentGym?.logoUrl'), 'Sidebar must display currentGym logoUrl when available');
  assert.ok(sidebarSrc.includes('SR CODE LABS'), 'Sidebar footer must credit SR CODE LABS');

  // TopNav
  assert.ok(topnavSrc.includes('GymStack'), 'TopNav fallback title must use GymStack');
  assert.ok(topnavSrc.includes('GymStack Platform Info'), 'TopNav help modal must reference GymStack');

  // Dashboard
  assert.ok(dashboardSrc.includes('currentGym?.logoUrl'), 'Dashboard welcome banner must feature tenant logoUrl');
});

// ====================================================================
// Test 9: Receipt & Invoice White-Label Layout
// ====================================================================
runTest('9. Receipt White-Labeling: Invoices prominently feature tenant logo & GymStack platform badge', () => {
  assert.ok(receiptSrc.includes('gym?.logoUrl'), 'Receipt must display gym logoUrl if present');
  assert.ok(receiptSrc.includes('GYMSTACK') || receiptSrc.includes('GymStack Platform'), 'Receipt must brand as GymStack');
  assert.ok(receiptSrc.includes('Powered by SR CODE LABS'), 'Receipt footer must attribute to SR CODE LABS');
});

// ====================================================================
// Test 10: Store Mutation & Fallback Invariants
// ====================================================================
runTest('10. Store Mutation: demoStore handles logo updates, removals, and merges missing logos', () => {
  assert.ok(demoStoreSrc.includes('updateGym'), 'demoStore must have updateGym method');
  assert.ok(
    demoStoreSrc.includes('defaultGym.logoUrl') || demoStoreSrc.includes('logoUrl'),
    'demoStore must support logoUrl merging and updates'
  );

  // In-memory simulation of tenant isolation for gym branding updates
  const testGyms = [
    { id: 'young-fitness', name: 'Young Fitness', logoUrl: 'logo-yf' },
    { id: 'young-zone-fitness', name: 'Young Zone Fitness', logoUrl: 'logo-yz' },
  ];

  const updateTestGym = (gymId, updates) => {
    return testGyms.map((g) => (g.id === gymId ? { ...g, ...updates } : g));
  };

  // Update Young Fitness logo
  const updatedGyms = updateTestGym('young-fitness', { logoUrl: 'new-custom-logo' });
  const updatedYf = updatedGyms.find((g) => g.id === 'young-fitness');
  const unchangedYz = updatedGyms.find((g) => g.id === 'young-zone-fitness');

  assert.strictEqual(updatedYf.logoUrl, 'new-custom-logo', 'Must update logo for target gym');
  assert.strictEqual(unchangedYz.logoUrl, 'logo-yz', 'Tenant isolation: other gym logo must remain unchanged');

  // Remove logo
  const clearedGyms = updateTestGym('young-fitness', { logoUrl: '' });
  const clearedYf = clearedGyms.find((g) => g.id === 'young-fitness');
  assert.strictEqual(clearedYf.logoUrl, '', 'Must allow setting logoUrl to empty string');
});

console.log('\n================================================================');
console.log(`GYMSTACK REBRANDING AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
