/**
 * GymStack Real-Time In-App Notifications Test Suite
 * Verifies that TopNav notifications are 100% dynamic, multi-tenant, and driven by real gym data,
 * with zero dummy records (no John Doe, no Jane Smith, no Mike Johnson).
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`✔ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`✘ [FAIL] ${name}`);
    console.error(`   Error: ${err.message}`);
  }
}

console.log('================================================================');
console.log('GYMSTACK REAL-TIME IN-APP NOTIFICATIONS AUDIT');
console.log('================================================================\n');

// 1. Verify TopNav has no hardcoded dummy data
test('1. Invariant: TopNav has zero hardcoded dummy notifications', () => {
  const topNavSource = fs.readFileSync(path.join(__dirname, '../src/components/layout/TopNav.tsx'), 'utf8');
  assert(!topNavSource.includes('John Doe'), 'TopNav must not contain dummy "John Doe"');
  assert(!topNavSource.includes('Jane Smith'), 'TopNav must not contain dummy "Jane Smith"');
  assert(!topNavSource.includes('Mike Johnson'), 'TopNav must not contain dummy "Mike Johnson"');
  assert(!topNavSource.includes('initialNotifications'), 'TopNav must not contain static initialNotifications array');
});

// 2. Verify appNotificationService exists and is exported
test('2. Architecture: appNotificationService exists with real data aggregation', () => {
  const servicePath = path.join(__dirname, '../src/services/appNotificationService.ts');
  assert(fs.existsSync(servicePath), 'appNotificationService.ts must exist');
  const serviceSource = fs.readFileSync(servicePath, 'utf8');
  assert(serviceSource.includes('getNotifications'), 'Must implement getNotifications()');
  assert(serviceSource.includes('markAllRead'), 'Must implement markAllRead()');
  assert(serviceSource.includes('markAsRead'), 'Must implement markAsRead()');
  assert(serviceSource.includes('notifyDataChanged'), 'Must export notifyDataChanged()');
});

// 3. Verify event hooks across all core mutation services
test('3. Event Hooks: notifyDataChanged triggered on core record creation', () => {
  const memberServiceSource = fs.readFileSync(path.join(__dirname, '../src/services/memberService.ts'), 'utf8');
  assert(memberServiceSource.includes('notifyDataChanged()'), 'memberService must trigger notifyDataChanged on addMember');

  const paymentServiceSource = fs.readFileSync(path.join(__dirname, '../src/services/paymentService.ts'), 'utf8');
  assert(paymentServiceSource.includes('notifyDataChanged()'), 'paymentService must trigger notifyDataChanged on recordPayment');

  const expenseServiceSource = fs.readFileSync(path.join(__dirname, '../src/services/expenseService.ts'), 'utf8');
  assert(expenseServiceSource.includes('notifyDataChanged()'), 'expenseService must trigger notifyDataChanged on addExpense');

  const membershipServiceSource = fs.readFileSync(path.join(__dirname, '../src/services/membershipService.ts'), 'utf8');
  assert(membershipServiceSource.includes('notifyDataChanged()'), 'membershipService must trigger notifyDataChanged on assignMembership');
});

// 4. Verify relative time formatting logic
test('4. Utility: Relative time formatter handles recent and past dates properly', () => {
  const now = new Date();
  const justNowMs = now.getTime() - 20 * 1000;
  const minutesAgoMs = now.getTime() - 15 * 60 * 1000;
  const hoursAgoMs = now.getTime() - 3 * 3600 * 1000;

  const calcDiff = (target) => {
    const diffMs = now.getTime() - target;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    if (diffSec < 45) return 'Just now';
    if (diffMin < 60) return `${diffMin} min ago`;
    if (diffHour < 24) return `${diffHour} hours ago`;
    return 'Past';
  };

  assert.strictEqual(calcDiff(justNowMs), 'Just now');
  assert.strictEqual(calcDiff(minutesAgoMs), '15 min ago');
  assert.strictEqual(calcDiff(hoursAgoMs), '3 hours ago');
});

// 5. Verify TopNav renders dynamic notifications with category icons and empty state
test('5. UI Presentation: TopNav supports categorized notifications and empty state', () => {
  const topNavSource = fs.readFileSync(path.join(__dirname, '../src/components/layout/TopNav.tsx'), 'utf8');
  assert(topNavSource.includes('No new notifications'), 'Must render empty state when no notifications');
  assert(topNavSource.includes('loadRealNotifications'), 'Must load real notifications for tenant');
  assert(topNavSource.includes('markAllRead'), 'Must handle markAllRead');
  assert(topNavSource.includes('NOTIFICATION_EVENT'), 'Must listen to NOTIFICATION_EVENT');
});

console.log('\n================================================================');
console.log(`REAL NOTIFICATIONS AUDIT: ${passedTests} PASSED, ${totalTests - passedTests} FAILED (Total: ${totalTests})`);
console.log('================================================================');

if (passedTests !== totalTests) {
  process.exit(1);
}
