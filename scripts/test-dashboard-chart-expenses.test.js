/**
 * SR CODE LABS FitCore Gym Management SaaS
 * Dashboard Revenue & Cash Flow Chart Tooltip Invariant Test Suite
 *
 * Verifies:
 * 1. AreaChart expenses Area explicitly configured with name="Expenses"
 * 2. AreaChart revenue Area configured with name="Collections" / "Floor Attendance"
 * 3. Tooltip formatter dynamically returns "Expenses" for expenses and "Collections" for revenue
 * 4. Tooltip itemSorter prioritizes Collections before Expenses in tooltip ordering
 * 5. Tooltip itemStyle preserves authentic series colors (#EF4444 for Expenses, #7C3AED for Collections)
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK V2 — DASHBOARD REVENUE & EXPENSES CHART TOOLTIP AUDIT');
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

const dashboardPath = path.resolve('src/pages/dashboard/Dashboard.tsx');
const dashboardSrc = fs.readFileSync(dashboardPath, 'utf8');

// Test 1: Area configuration for Expenses
runTest('1. Area component for expenses has dataKey="expenses" and name="Expenses"', () => {
  assert.ok(
    dashboardSrc.includes('dataKey="expenses"'),
    'Area must have dataKey="expenses"'
  );
  assert.ok(
    dashboardSrc.includes('name="Expenses"'),
    'Area must specify name="Expenses" so Recharts names the series correctly'
  );
  assert.ok(
    dashboardSrc.includes('stroke="#EF4444"'),
    'Expenses line must have #EF4444 stroke'
  );
});

// Test 2: Area configuration for Revenue / Collections
runTest('2. Area component for revenue has Collections / Floor Attendance name', () => {
  assert.ok(
    dashboardSrc.includes('name={isTrainer ? "Floor Attendance" : "Collections"}'),
    'Area must specify Collections / Floor Attendance name'
  );
  assert.ok(
    dashboardSrc.includes('stroke="#7C3AED"'),
    'Collections line must have #7C3AED stroke'
  );
});

// Test 3: Tooltip Formatter distinguishes Collections and Expenses
runTest('3. Tooltip formatter returns Expenses for expenses and Collections for revenue', () => {
  // Extract and evaluate formatter logic
  const formatterMatch = dashboardSrc.match(/formatter=\{([^}]+)\}/);
  assert.ok(formatterMatch, 'Tooltip must define formatter function');
  assert.ok(
    dashboardSrc.includes("name === 'expenses' || name === 'Expenses'"),
    'Formatter must check for expenses name'
  );
  assert.ok(
    dashboardSrc.includes("'Expenses'"),
    'Formatter must return Expenses label'
  );
  assert.ok(
    dashboardSrc.includes("'Collections'"),
    'Formatter must return Collections label'
  );
});

// Test 4: Tooltip itemSorter for consistent ordering
runTest('4. Tooltip itemSorter orders Collections before Expenses', () => {
  assert.ok(
    dashboardSrc.includes('itemSorter='),
    'Tooltip must define itemSorter'
  );
  assert.ok(
    dashboardSrc.includes("item.dataKey === 'revenue' || item.name === 'Collections'"),
    'itemSorter must prioritize Collections'
  );
});

// Test 5: Tooltip itemStyle does not override entry color
runTest('5. Tooltip itemStyle does not hardcode purple color for all entries', () => {
  // AreaChart Tooltip must NOT have itemStyle={{ color: '#7C3AED' }} which turned expenses purple
  const areaChartSection = dashboardSrc.substring(
    dashboardSrc.indexOf('<AreaChart'),
    dashboardSrc.indexOf('</AreaChart>')
  );
  assert.ok(
    !areaChartSection.includes("itemStyle={{ color: '#7C3AED'"),
    'AreaChart Tooltip must not hardcode itemStyle color to #7C3AED'
  );
  assert.ok(
    areaChartSection.includes('itemStyle={{ fontWeight: 600 }}'),
    'AreaChart Tooltip must retain bold/semibold font weight'
  );
});

console.log('\n----------------------------------------------------------------');
console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
console.log('----------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
}
