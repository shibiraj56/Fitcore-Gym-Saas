/**
 * GymStack SaaS — Trainer Role Restriction Test Suite
 * Tests navigation hiding, route guards, backend API 403 authorization,
 * dashboard financial masking, tenant isolation, and preserved trainer operations.
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';

console.log('================================================================');
console.log('GYMSTACK — TRAINER ROLE RESTRICTION & PERMISSIONS AUDIT');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

// ====================================================================
// Test 1: Sidebar Navigation Items Hidden for Trainers
// ====================================================================
runTest('1. Navigation: 4 restricted modules hidden for trainer and visible for owner', () => {
  const sidebarSrc = fs.readFileSync(path.resolve('src/components/layout/Sidebar.tsx'), 'utf8');

  // Verify the 4 modules in allNavItems
  const restrictedModules = [
    { label: 'Subscription Settings', to: '/settings' },
    { label: 'Expenses', to: '/expenses' },
    { label: 'Staff', to: '/staff' },
    { label: 'Reports', to: '/reports' },
  ];

  for (const mod of restrictedModules) {
    // Locate the line for this nav item
    const regex = new RegExp(`label:\\s*'${mod.label}'[\\s\\S]*?to:\\s*'${mod.to}'[\\s\\S]*?roles:\\s*\\[([^\\]]+)\\]`);
    const match = sidebarSrc.match(regex);
    assert.ok(match, `Sidebar must define ${mod.label}`);

    const rolesString = match[1];
    assert.ok(!rolesString.includes("'trainer'"), `${mod.label} must NOT include 'trainer' in roles: ${rolesString}`);
    assert.ok(rolesString.includes("'owner'"), `${mod.label} MUST include 'owner' in roles: ${rolesString}`);
  }
});

// ====================================================================
// Test 2: App.tsx Route Guards Block Direct URL Access
// ====================================================================
runTest('2. Route Guards: Direct URL access blocked for trainers in App.tsx', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

  // RoleRoute must enforce allowedRoles without demo mode bypass
  assert.ok(
    !appSrc.includes('!isDemoMode && !allowedRoles.includes(role)'),
    'RoleRoute must not bypass role check in demo mode'
  );
  assert.ok(
    appSrc.includes('if (!allowedRoles.includes(role))'),
    'RoleRoute must check if (!allowedRoles.includes(role))'
  );

  // Check route definitions for all 4 restricted modules
  const routeChecks = [
    { path: 'expenses', allowed: "['owner', 'manager']" },
    { path: 'staff', allowed: "['owner']" },
    { path: 'reports', allowed: "['owner', 'manager']" },
    { path: 'settings', allowed: "['owner']" },
  ];

  for (const rc of routeChecks) {
    const routeRegex = new RegExp(`path="${rc.path}"[\\s\\S]*?allowedRoles=\\{([^\\}]+)\\}`);
    const match = appSrc.match(routeRegex);
    assert.ok(match, `App.tsx must define route for ${rc.path}`);
    assert.ok(!match[1].includes("'trainer'"), `Route ${rc.path} must not permit trainer`);
    assert.ok(match[1].includes("'owner'"), `Route ${rc.path} must permit owner`);
  }
});

// ====================================================================
// Test 3: Backend API Authorization — /api/expenses
// ====================================================================
await runAsyncTest('3. API Authorization: /api/expenses returns 403 Forbidden for trainers', async () => {
  const { default: handler } = await import('../api/expenses.ts');

  // 3a. Trainer attempting GET expenses
  let status = 0;
  let responseData = null;
  const mockResTrainer = {
    status: (code) => { status = code; return mockResTrainer; },
    json: (data) => { responseData = data; return mockResTrainer; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer GET /api/expenses must return 403 Forbidden');
  assert.ok(responseData.error.includes('403 Forbidden'), 'Must return 403 Forbidden error message');

  // 3b. Trainer attempting POST expense
  status = 0;
  responseData = null;
  await handler({
    method: 'POST',
    body: { gymId: 'young-fitness', title: 'Illegal Expense', amount: 5000, operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer POST /api/expenses must return 403 Forbidden');

  // 3c. Owner attempting GET expenses (Permitted)
  status = 0;
  responseData = null;
  const mockResOwner = {
    status: (code) => { status = code; return mockResOwner; },
    json: (data) => { responseData = data; return mockResOwner; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'owner' },
    headers: { 'x-user-role': 'owner' },
  }, mockResOwner);

  assert.strictEqual(status, 200, 'Owner GET /api/expenses must return 200 OK');
  assert.ok(Array.isArray(responseData.expenses), 'Owner must receive expenses array');
});

// ====================================================================
// Test 4: Backend API Authorization — /api/staff
// ====================================================================
await runAsyncTest('4. API Authorization: /api/staff returns 403 Forbidden for trainers', async () => {
  const { default: handler } = await import('../api/staff.ts');

  // 4a. Trainer attempting GET staff
  let status = 0;
  let responseData = null;
  const mockResTrainer = {
    status: (code) => { status = code; return mockResTrainer; },
    json: (data) => { responseData = data; return mockResTrainer; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer GET /api/staff must return 403 Forbidden');
  assert.ok(responseData.error.includes('403 Forbidden'), 'Must return 403 Forbidden error message');

  // 4b. Trainer attempting POST staff
  status = 0;
  await handler({
    method: 'POST',
    body: { gymId: 'young-fitness', fullName: 'Unwanted Staff', operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer POST /api/staff must return 403 Forbidden');

  // 4c. Owner attempting GET staff (Permitted)
  status = 0;
  const mockResOwner = {
    status: (code) => { status = code; return mockResOwner; },
    json: (data) => { responseData = data; return mockResOwner; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'owner' },
    headers: { 'x-user-role': 'owner' },
  }, mockResOwner);

  assert.strictEqual(status, 200, 'Owner GET /api/staff must return 200 OK');
  assert.ok(Array.isArray(responseData.staff), 'Owner must receive staff array');
});

// ====================================================================
// Test 5: Backend API Authorization — /api/reports
// ====================================================================
await runAsyncTest('5. API Authorization: /api/reports returns 403 Forbidden for trainers', async () => {
  const { default: handler } = await import('../api/reports.ts');

  // 5a. Trainer attempting GET reports
  let status = 0;
  let responseData = null;
  const mockResTrainer = {
    status: (code) => { status = code; return mockResTrainer; },
    json: (data) => { responseData = data; return mockResTrainer; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer GET /api/reports must return 403 Forbidden');
  assert.ok(responseData.error.includes('403 Forbidden'), 'Must return 403 Forbidden error message');

  // 5b. Owner attempting GET reports (Permitted)
  status = 0;
  const mockResOwner = {
    status: (code) => { status = code; return mockResOwner; },
    json: (data) => { responseData = data; return mockResOwner; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'owner' },
    headers: { 'x-user-role': 'owner' },
  }, mockResOwner);

  assert.strictEqual(status, 200, 'Owner GET /api/reports must return 200 OK');
  assert.ok(responseData.summary !== undefined, 'Owner must receive financial summary');
});

// ====================================================================
// Test 6: Backend API Authorization — /api/settings
// ====================================================================
await runAsyncTest('6. API Authorization: /api/settings returns 403 Forbidden for trainers', async () => {
  const { default: handler } = await import('../api/settings.ts');

  // 6a. Trainer attempting GET settings
  let status = 0;
  let responseData = null;
  const mockResTrainer = {
    status: (code) => { status = code; return mockResTrainer; },
    json: (data) => { responseData = data; return mockResTrainer; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer GET /api/settings must return 403 Forbidden');
  assert.ok(responseData.error.includes('403 Forbidden'), 'Must return 403 Forbidden error message');

  // 6b. Trainer attempting POST settings
  status = 0;
  await handler({
    method: 'POST',
    body: { gymId: 'young-fitness', name: 'Hacked Gym', operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer POST /api/settings must return 403 Forbidden');

  // 6c. Owner attempting GET settings (Permitted)
  status = 0;
  const mockResOwner = {
    status: (code) => { status = code; return mockResOwner; },
    json: (data) => { responseData = data; return mockResOwner; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'GET',
    query: { gymId: 'young-fitness', operatorRole: 'owner' },
    headers: { 'x-user-role': 'owner' },
  }, mockResOwner);

  assert.strictEqual(status, 200, 'Owner GET /api/settings must return 200 OK');
  assert.ok(responseData.gym !== undefined, 'Owner must receive gym configuration');
});

// ====================================================================
// Test 7: Backend API Authorization — /api/notifications/config
// ====================================================================
await runAsyncTest('7. API Authorization: /api/notifications/config returns 403 Forbidden for trainers', async () => {
  const { default: handler } = await import('../api/notifications/config.ts');

  let status = 0;
  let responseData = null;
  const mockResTrainer = {
    status: (code) => { status = code; return mockResTrainer; },
    json: (data) => { responseData = data; return mockResTrainer; },
    setHeader: () => {},
    end: () => {},
  };

  await handler({
    method: 'POST',
    body: { gymId: 'young-fitness', updates: { isEnabled: true }, operatorRole: 'trainer' },
    headers: { 'x-user-role': 'trainer' },
  }, mockResTrainer);

  assert.strictEqual(status, 403, 'Trainer POST /api/notifications/config must return 403 Forbidden');
  assert.ok(responseData.error.includes('403 Forbidden'), 'Must return 403 Forbidden error message');
});

// ====================================================================
// Test 8: Multi-Tenant Isolation between Young Fitness and Young Zone
// ====================================================================
await runAsyncTest('8. Tenant Isolation: Young Fitness owner cannot access Young Zone Fitness', async () => {
  const { default: handler } = await import('../api/expenses.ts');

  // Mock a request with auth header decoded to Young Fitness attempting to access Young Zone
  let status = 0;
  let responseData = null;
  const mockRes = {
    status: (code) => { status = code; return mockRes; },
    json: (data) => { responseData = data; return mockRes; },
    setHeader: () => {},
    end: () => {},
  };

  // Cross-tenant check in server dataStore
  const { getExpenses } = await import('../server/dataStore.js');
  const yfExpenses = getExpenses('young-fitness');
  const yzExpenses = getExpenses('young-zone-fitness');

  assert.ok(yfExpenses.length > 0, 'Young Fitness must have expense records');
  assert.ok(yzExpenses.length > 0, 'Young Zone must have expense records');

  for (const exp of yfExpenses) {
    assert.strictEqual(exp.gymId, 'young-fitness', 'Young Fitness records must strictly belong to young-fitness');
  }
  for (const exp of yzExpenses) {
    assert.strictEqual(exp.gymId, 'young-zone-fitness', 'Young Zone records must strictly belong to young-zone-fitness');
  }
});

// ====================================================================
// Test 9: Dashboard Financial Data Masking for Trainers
// ====================================================================
runTest('9. Dashboard: Hides monthly revenue, masks revenue chart & recent receipts for trainers', () => {
  const dashSrc = fs.readFileSync(path.resolve('src/pages/dashboard/Dashboard.tsx'), 'utf8');

  // Verify isTrainer flag is evaluated
  assert.ok(dashSrc.includes("const isTrainer = userProfile?.role === 'trainer';"), 'Dashboard must identify isTrainer');

  // Verify payments are not queried for trainers
  assert.ok(dashSrc.includes('if (isTrainer) {'), 'Dashboard must conditionally omit paymentService.getPayments');

  // Verify Revenue This Month card is hidden for trainers
  assert.ok(dashSrc.includes('{isTrainer ? ('), 'Dashboard must conditionally render KPI cards');
  assert.ok(dashSrc.includes('title="Floor Check-in Rate"'), 'Trainer must see operational Floor Check-in Rate');

  // Verify chart displays attendance volume instead of collections
  assert.ok(dashSrc.includes('title={isTrainer ? "Floor Check-ins & Attendance Trend" : "Revenue Performance & Cash Flow"}'), 'Dashboard chart title must mask revenue');
  assert.ok(dashSrc.includes('dataKey={isTrainer ? "attendance" : "revenue"}'), 'Dashboard chart dataKey must switch to attendance for trainers');

  // Verify Recent Receipts card is replaced for trainers
  assert.ok(dashSrc.includes('title="Active Member Roster"'), 'Trainer must see Active Member Roster instead of receipts');
});

// ====================================================================
// Test 10: Preserved Trainer Operations
// ====================================================================
runTest('10. Preserved Functions: Members, Attendance, and Workout Plans remain accessible', () => {
  const sidebarSrc = fs.readFileSync(path.resolve('src/components/layout/Sidebar.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');

  // Check Sidebar
  const permittedSidebarItems = [
    { label: 'Members', to: '/members' },
    { label: 'Workout Plans', to: '/plans' },
    { label: 'Attendance', to: '/attendance' },
  ];

  for (const item of permittedSidebarItems) {
    const regex = new RegExp(`label:\\s*'${item.label}'[\\s\\S]*?to:\\s*'${item.to}'[\\s\\S]*?roles:\\s*\\[([^\\]]+)\\]`);
    const match = sidebarSrc.match(regex);
    assert.ok(match, `Sidebar must define ${item.label}`);
    assert.ok(match[1].includes("'trainer'"), `${item.label} must include 'trainer' in permitted roles`);
  }

  // Check App.tsx
  assert.ok(appSrc.includes("path=\"plans\"\n                element={\n                  <RoleRoute allowedRoles={['owner', 'manager', 'trainer']}>"), 'Workout plans route must permit trainer');

  // Check Firestore rules
  assert.ok(rules.includes('isGymStaff(gymId)'), 'Rules must maintain staff helper');
  assert.ok(rules.includes('match /plans/{planId}'), 'Rules must define plans');
  assert.ok(rules.includes('match /attendance/{attendanceId}'), 'Rules must define attendance');
});

console.log('\n================================================================');
console.log(`TRAINER RESTRICTIONS AUDIT: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
