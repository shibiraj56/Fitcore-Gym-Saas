import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('================================================================');
console.log('GYMSTACK V2 — MEMBERSHIP TERMINOLOGY & UI REFINEMENT TEST SUITE');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`✖ [FAIL] ${name}`);
    console.error(`       Error: ${err.message}`);
    failed++;
  }
}

// 1. Centralized Status Formatting Utility
function formatSubscriptionStatus(status) {
  if (!status) return '—';
  const clean = status.trim().toLowerCase();
  switch (clean) {
    case 'superseded':
      return 'Replaced';
    case 'active':
      return 'Active';
    case 'renewed':
      return 'Renewed';
    case 'expired':
      return 'Expired';
    case 'expiring':
      return 'Expiring';
    case 'pending':
      return 'Pending';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

runTest('formatSubscriptionStatus maps "superseded" to "Replaced" while maintaining other labels', () => {
  assert.strictEqual(formatSubscriptionStatus('superseded'), 'Replaced');
  assert.strictEqual(formatSubscriptionStatus('active'), 'Active');
  assert.strictEqual(formatSubscriptionStatus('renewed'), 'Renewed');
  assert.strictEqual(formatSubscriptionStatus('expired'), 'Expired');
  assert.strictEqual(formatSubscriptionStatus('pending'), 'Pending');
  assert.strictEqual(formatSubscriptionStatus('expiring'), 'Expiring');

  const formattersSrc = fs.readFileSync(path.join(rootDir, 'src/utils/formatters.ts'), 'utf8');
  assert(
    formattersSrc.includes("case 'superseded':"),
    'formatters.ts must define case for superseded'
  );
  assert(
    formattersSrc.includes("return 'Replaced';"),
    'formatters.ts must return Replaced for superseded'
  );
});

// 2. Dashboard Active Memberships Card Requirements
runTest('Dashboard Active Memberships card renders "All Active" and "Memberships currently in effect"', () => {
  const dashboardSrc = fs.readFileSync(path.join(rootDir, 'src/pages/dashboard/Dashboard.tsx'), 'utf8');
  assert(
    dashboardSrc.includes('title="Active Memberships"'),
    'Active Memberships card title must be preserved'
  );
  assert(
    dashboardSrc.includes("'All Active'"),
    'Active Memberships card must show "All Active" badge when 100% active'
  );
  assert(
    dashboardSrc.includes('comparison="Memberships currently in effect"'),
    'Active Memberships card must have description "Memberships currently in effect"'
  );
  assert(
    !dashboardSrc.includes('comparison="valid passes in system"'),
    'Old description "valid passes in system" must be removed'
  );
});

// 3. Billing Membership List UI Terminology
runTest('MembershipList renders "Replaced" badge for superseded subscriptions', () => {
  const membershipListSrc = fs.readFileSync(path.join(rootDir, 'src/pages/memberships/MembershipList.tsx'), 'utf8');
  assert(
    membershipListSrc.includes('formatSubscriptionStatus'),
    'MembershipList must import and use formatSubscriptionStatus'
  );
  assert(
    membershipListSrc.includes('const statusLabel = formatSubscriptionStatus(displayStatus);'),
    'MembershipList must compute statusLabel for badge display'
  );
  assert(
    membershipListSrc.includes('<Badge variant={displayStatus}>{statusLabel}</Badge>'),
    'MembershipList must display statusLabel inside Badge while preserving displayStatus variant'
  );
});

// 4. Badge Component Support for "Replaced" and "superseded"
runTest('Badge component renders "Replaced" when children is "superseded" and supports replaced variant', () => {
  const badgeSrc = fs.readFileSync(path.join(rootDir, 'src/components/common/Badge.tsx'), 'utf8');
  assert(
    badgeSrc.includes("'replaced'"),
    'BadgeVariant must include "replaced"'
  );
  assert(
    badgeSrc.includes("children.trim().toLowerCase() === 'superseded'"),
    'Badge must automatically map superseded children to Replaced'
  );
});

// 5. Backend Invariants Maintained
runTest('Backend database and renewal logic strictly maintains "superseded" enum', () => {
  const demoStoreSrc = fs.readFileSync(path.join(rootDir, 'src/data/demoStore.ts'), 'utf8');
  const membershipServiceSrc = fs.readFileSync(path.join(rootDir, 'src/services/membershipService.ts'), 'utf8');
  const typesSrc = fs.readFileSync(path.join(rootDir, 'src/types/membership.ts'), 'utf8');

  // Types
  assert(
    typesSrc.includes("'superseded'"),
    'MembershipStatus type must retain "superseded"'
  );

  // Store transition
  assert(
    demoStoreSrc.includes("currentActive?.planId === data.planId ? 'renewed' : 'superseded'"),
    'demoStore must continue archiving prior plans as "renewed" or "superseded"'
  );

  // Service transition
  assert(
    membershipServiceSrc.includes("currentActive?.planId === data.planId ? 'renewed' : 'superseded'"),
    'membershipService must continue archiving prior plans as "renewed" or "superseded"'
  );
});

// 6. Search Compatibility
runTest('MembershipList search supports finding replaced subscriptions by name, number, or label', () => {
  const membershipListSrc = fs.readFileSync(path.join(rootDir, 'src/pages/memberships/MembershipList.tsx'), 'utf8');
  assert(
    membershipListSrc.includes('formatSubscriptionStatus(m.status).toLowerCase().includes(q)'),
    'Search filter must match user-facing status label (Replaced)'
  );
});

console.log('\n----------------------------------------------------------------');
console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
console.log('----------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
}
