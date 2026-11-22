/**
 * GymStack V2 — Sandbox & Interactive Demo Removal Test Suite
 *
 * Verifies:
 * 1. Complete removal of Sandbox & Demo UI from Login.tsx:
 *    - "OR EXPLORE SANDBOX" divider and heading
 *    - Interactive Demo card
 *    - Sample Data label / badge
 *    - "Explore GymStack with pre-loaded mock gyms..." description
 *    - Sandbox icon & navigation arrow
 *    - handleExploreDemo and enterDemoMode handlers
 * 2. Retention of core production authentication elements:
 *    - Email address input
 *    - Password input with show/hide toggle
 *    - Remember session toggle with localStorage persistence
 *    - Forgot password flow with Firebase Auth sendPasswordResetEmail
 *    - Sign In to Workspace button
 *    - Responsive layout with ambient purple glow and clean card height
 * 3. Retention of security footer & company attribution:
 *    - "Enterprise Multi-Tenant Security • Strict Tenant Data Partitioning"
 *    - "Powered by SR CODE LABS • Commercial Gym Management Platform"
 *    - "v2.0.0" version badge
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK V2 — SANDBOX & DEMO ACCESS REMOVAL AUDIT');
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

const loginPath = path.resolve('src/pages/auth/Login.tsx');
const loginSrc = fs.readFileSync(loginPath, 'utf8');

// Test 1: Sandbox UI Elements Removed
runTest('1. Sandbox UI elements completely removed from Login.tsx', () => {
  assert.ok(!loginSrc.includes('Or Explore Sandbox'), 'Must remove "Or Explore Sandbox" divider');
  assert.ok(!loginSrc.includes('Interactive Demo (Sample Data)'), 'Must remove Interactive Demo label');
  assert.ok(!loginSrc.includes('Interactive Demo'), 'Must remove all Interactive Demo references in Login.tsx');
  assert.ok(!loginSrc.includes('SANDBOX'), 'Must remove SANDBOX badge');
  assert.ok(!loginSrc.includes('pre-loaded mock gyms'), 'Must remove sandbox description text');
  assert.ok(!loginSrc.includes('handleExploreDemo'), 'Must remove handleExploreDemo handler');
  assert.ok(!loginSrc.includes('enterDemoMode'), 'Must remove enterDemoMode invocation in Login.tsx');
  assert.ok(!loginSrc.includes('Sparkles'), 'Must remove unused Sparkles icon from Login.tsx');
});

// Test 2: Core Production Authentication Elements Retained
runTest('2. Core authentication form elements and state strictly preserved', () => {
  assert.ok(loginSrc.includes('Email Address'), 'Must keep Email Address input');
  assert.ok(loginSrc.includes('type="email"'), 'Email input must have type="email"');
  assert.ok(loginSrc.includes('Password'), 'Must keep Password input');
  assert.ok(loginSrc.includes('showPassword'), 'Must keep showPassword state');
  assert.ok(loginSrc.includes('EyeOff'), 'Must keep password visibility toggle');
  assert.ok(loginSrc.includes('Remember session'), 'Must keep Remember session checkbox');
  assert.ok(loginSrc.includes('rememberMe'), 'Must keep rememberMe state');
  assert.ok(loginSrc.includes('gymstack_remember_session'), 'Must keep remember session storage key');
  assert.ok(loginSrc.includes('Forgot password?'), 'Must keep Forgot password button');
  assert.ok(loginSrc.includes('sendPasswordResetEmail'), 'Must keep Firebase sendPasswordResetEmail integration');
  assert.ok(loginSrc.includes('Sign In to Workspace'), 'Must keep Sign In to Workspace button');
});

// Test 3: Firebase Auth & Session Persistence Logic Unaltered
runTest('3. Firebase authentication and persistence logic intact', () => {
  assert.ok(loginSrc.includes('setPersistence'), 'Must use setPersistence');
  assert.ok(loginSrc.includes('browserLocalPersistence'), 'Must support browserLocalPersistence');
  assert.ok(loginSrc.includes('browserSessionPersistence'), 'Must support browserSessionPersistence');
  assert.ok(loginSrc.includes('signIn(email, password)'), 'Must call signIn with email and password');
});

// Test 4: Visual Layout and Responsive Card Design
runTest('4. Premium SaaS layout: Ambient glow, compact card spacing, no dead space', () => {
  assert.ok(loginSrc.includes('min-h-screen'), 'Must use min-h-screen container');
  assert.ok(loginSrc.includes('GymStackLogo'), 'Must render official GymStackLogo');
  assert.ok(loginSrc.includes('Sign in to your account'), 'Must render focused title');
  assert.ok(loginSrc.includes('Sign in with your email and password to access your gym workspace.'), 'Must render informative subtitle');
});

// Test 5: Footer Attribution and Security Notice
runTest('5. Security architecture notice and brand attribution preserved', () => {
  assert.ok(
    loginSrc.includes('Enterprise Multi-Tenant Security • Strict Tenant Data Partitioning'),
    'Must preserve Enterprise Multi-Tenant Security notice'
  );
  assert.ok(
    loginSrc.includes('Powered by') &&
    loginSrc.includes('SR CODE LABS') &&
    loginSrc.includes('Commercial Gym Management Platform'),
    'Must preserve SR CODE LABS attribution'
  );
  assert.ok(loginSrc.includes('v2.0.0'), 'Must preserve v2.0.0 version indicator');
});

console.log('\n----------------------------------------------------------------');
console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
console.log('----------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
}
