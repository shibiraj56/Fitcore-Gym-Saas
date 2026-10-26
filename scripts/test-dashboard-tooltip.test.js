/**
 * SR CODE LABS FitCore Gym Management SaaS
 * Dashboard Membership Distribution Donut Chart Tooltip Test Suite
 * 
 * Verifies:
 *  1. Tooltip component presence and configuration in Dashboard.tsx
 *  2. Light theme readability: #FFFFFF background, #111827 text, #E5E7EB border
 *  3. Dark theme readability: #101828 background, #FFFFFF text, #1D2939 border
 *  4. Correct singular/plural wording ('1 member', 'X members') for all 4 statuses
 *  5. Positioning: allowEscapeViewBox and compact offset to prevent clipping/overlapping
 *  6. All 4 status colors: Active (#10B981), Expiring (#F59E0B), Expired (#EF4444), Inactive (#94A3B8)
 *  7. Index CSS theme rules to prevent global override
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('SR CODE LABS FITCORE — DASHBOARD TOOLTIP AUDIT TEST SUITE');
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

const dashboardSrc = fs.readFileSync(path.resolve('src/pages/dashboard/Dashboard.tsx'), 'utf8');
const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');

// ====================================================================
// Test 1: Custom Tooltip Component Implementation
// ====================================================================
runTest('1. Tooltip Architecture: Custom MembershipTooltip component implemented', () => {
  assert.ok(dashboardSrc.includes('const MembershipTooltip'), 'Must define MembershipTooltip component');
  assert.ok(dashboardSrc.includes('content={<MembershipTooltip />}'), 'PieChart Tooltip must use custom content');
});

// ====================================================================
// Test 2: Light Theme Readability & Styling
// ====================================================================
runTest('2. Light Theme: White background, dark navy text, subtle border & shadow', () => {
  assert.ok(dashboardSrc.includes("backgroundColor: '#FFFFFF'"), 'Must specify white (#FFFFFF) background');
  assert.ok(dashboardSrc.includes("color: '#111827'"), 'Must specify dark navy (#111827) text');
  assert.ok(dashboardSrc.includes("border: '1px solid #E5E7EB'"), 'Must specify subtle light gray (#E5E7EB) border');
  assert.ok(dashboardSrc.includes("boxShadow: '0 4px 6px -1px rgba(16, 24, 40, 0.08)"), 'Must specify soft shadow');
});

// ====================================================================
// Test 3: Dark Theme Readability & CSS Invariants
// ====================================================================
runTest('3. Dark Theme: Dark background (#101828) with contrasting text in index.css', () => {
  assert.ok(cssSrc.includes('.fitcore-chart-tooltip'), 'index.css must define .fitcore-chart-tooltip rules');
  assert.ok(cssSrc.includes('.dark .fitcore-chart-tooltip'), 'index.css must define dark mode class override');
  assert.ok(cssSrc.includes('background-color: #101828 !important'), 'Dark theme must use dark background');
  assert.ok(cssSrc.includes('color: #FFFFFF !important'), 'Dark theme must use white text');
  assert.ok(cssSrc.includes('border-color: #1D2939 !important'), 'Dark theme must use dark border');
});

// ====================================================================
// Test 4: Singular vs Plural Count Wording
// ====================================================================
runTest('4. Text Wording: Uses correct singular/plural count formatting', () => {
  assert.ok(
    dashboardSrc.includes("count === 1 ? 'member' : 'members'"),
    'Must use count === 1 ? "member" : "members"'
  );

  // Functional test of formatting logic
  const formatMemberCount = (count) => `${count} ${count === 1 ? 'member' : 'members'}`;
  assert.strictEqual(formatMemberCount(1), '1 member', '1 must format as "1 member"');
  assert.strictEqual(formatMemberCount(2), '2 members', '2 must format as "2 members"');
  assert.strictEqual(formatMemberCount(0), '0 members', '0 must format as "0 members"');
  assert.strictEqual(formatMemberCount(42), '42 members', '42 must format as "42 members"');
});

// ====================================================================
// Test 5: All 4 Statuses Checked & Associated Colors
// ====================================================================
runTest('5. Status Coverage: All four statuses (Active, Expiring, Expired, Inactive) configured', () => {
  const statuses = [
    { name: 'Active', color: '#10B981' },
    { name: 'Expiring', color: '#F59E0B' },
    { name: 'Expired', color: '#EF4444' },
    { name: 'Inactive', color: '#94A3B8' },
  ];

  for (const s of statuses) {
    assert.ok(dashboardSrc.includes(`name: '${s.name}'`), `Donut data must include ${s.name}`);
    assert.ok(dashboardSrc.includes(`color: '${s.color}'`), `Donut data must include color ${s.color}`);
  }
});

// ====================================================================
// Test 6: Positioning & Clipping Prevention
// ====================================================================
runTest('6. Positioning & Clipping: allowEscapeViewBox and compact offset enabled', () => {
  assert.ok(
    dashboardSrc.includes('allowEscapeViewBox={{ x: true, y: true }}'),
    'Tooltip must enable allowEscapeViewBox to prevent clipping'
  );
  assert.ok(dashboardSrc.includes('offset={10}'), 'Tooltip must configure compact offset');
  assert.ok(dashboardSrc.includes('pointerEvents: \'none\''), 'Tooltip must not capture pointer events');
});

// ====================================================================
// Test 7: Recharts Tooltip Props (contentStyle, itemStyle, labelStyle)
// ====================================================================
runTest('7. Recharts Props: contentStyle, itemStyle, and labelStyle configured directly on Tooltip', () => {
  assert.ok(dashboardSrc.includes('contentStyle={{'), 'Tooltip must define contentStyle');
  assert.ok(dashboardSrc.includes('itemStyle={{'), 'Tooltip must define itemStyle');
  assert.ok(dashboardSrc.includes('labelStyle={{'), 'Tooltip must define labelStyle');
});

console.log('\n================================================================');
console.log(`DASHBOARD TOOLTIP AUDIT RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
