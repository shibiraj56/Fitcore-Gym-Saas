/**
 * GymStack V2 — Complete Responsive Login Page Redesign Audit
 * 
 * Verifies all criteria specified in the redesign requirements:
 * 1. Split-screen desktop architecture (1024px+):
 *    - 55% Branding & Hero Section (lg:col-span-7)
 *    - 45% Authentication Section (lg:col-span-5)
 * 2. Left Hero Branding & Content:
 *    - Full-height gym photograph (/gym-hero.jpg, object-cover)
 *    - Dark charcoal (#090611) & purple/violet ambient lighting overlays
 *    - Official GymStackLogo positioned top-left
 *    - Headline with gradient highlight: "Your Gym. Your Business. One Powerful Platform."
 *    - Accurate description text
 *    - 3 Feature highlights with Lucide icons (Users, CalendarCheck, TrendingUp) with purple accents
 * 3. Right Authentication Area:
 *    - Clean lavender-white background (#F8F7FC)
 *    - Official GymStackLogo with tagline: "Your Gym. Everything Connected."
 *    - Elevated login card with max-width ~500-520px
 *    - "Sign in to your account" heading & description
 *    - Email address input (48px touch target, autocomplete)
 *    - Password input with toggle (48px touch target, autocomplete)
 *    - Remember session toggle with localStorage key
 *    - Forgot password action with Firebase reset email
 *    - Sign In to Workspace button
 *    - Strictly NO sandbox or interactive demo elements
 * 4. Mobile & Tablet Responsiveness:
 *    - Stacked single-column layout on mobile (<768px) and tablet (<1024px)
 *    - Hero occupying top section with smooth rounded curved transition (rounded-t-3xl, negative margin)
 *    - 48px minimum touch targets and full-width buttons
 *    - iOS safe-area insets (pb-safe) and no horizontal overflow
 * 5. Security Footer:
 *    - "Enterprise Multi-Tenant Security • Strict Tenant Data Partitioning"
 *    - "Powered by SR CODE LABS • Commercial Gym Management Platform"
 *    - "v2.0.0" version badge
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK V2 — RESPONSIVE LOGIN REDESIGN AUDIT');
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

// Test 1: Desktop Split-Screen Architecture
runTest('1. Desktop Layout: Split-screen 12-column grid (55% / 45%)', () => {
  assert.ok(loginSrc.includes('lg:grid lg:grid-cols-12'), 'Must use 12-column grid for desktop');
  assert.ok(loginSrc.includes('lg:col-span-7'), 'Left hero section must occupy 7/12 columns (~55%)');
  assert.ok(loginSrc.includes('lg:col-span-5'), 'Right auth section must occupy 5/12 columns (~45%)');
});

// Test 2: Hero Section Gym Photo & Ambient Purple Lighting
runTest('2. Hero Section: Gym photo, charcoal overlay & violet ambient glows', () => {
  assert.ok(loginSrc.includes('src="/gym-hero.jpg"'), 'Must render /gym-hero.jpg gym photograph');
  assert.ok(loginSrc.includes('object-cover'), 'Gym photo must cover without distortion');
  assert.ok(loginSrc.includes('#090611'), 'Must use dark charcoal overlay (#090611)');
  assert.ok(loginSrc.includes('bg-gradient-to-tr') && loginSrc.includes('#7C3AED'), 'Must use purple ambient lighting overlay');
});

// Test 3: Hero Headline, Gradient Accent & Description
runTest('3. Hero Messaging: "Your Gym. Your Business. One Powerful Platform."', () => {
  assert.ok(loginSrc.includes('Your Gym.'), 'Must include "Your Gym." headline');
  assert.ok(loginSrc.includes('Your Business.'), 'Must include "Your Business." headline');
  assert.ok(loginSrc.includes('One Powerful Platform.'), 'Must include "One Powerful Platform."');
  assert.ok(loginSrc.includes('bg-clip-text text-transparent'), 'Must use gradient text highlight for "One Powerful Platform."');
  assert.ok(loginSrc.includes('Manage memberships, track attendance, streamline payments'), 'Must include full description text');
});

// Test 4: Feature Highlights with Lucide Icons
runTest('4. Feature Highlights: Manage Members, Track Attendance, Grow Your Business', () => {
  assert.ok(loginSrc.includes('Manage Members'), 'Must include "Manage Members" highlight');
  assert.ok(loginSrc.includes('Track Attendance'), 'Must include "Track Attendance" highlight');
  assert.ok(loginSrc.includes('Grow Your Business'), 'Must include "Grow Your Business" highlight');
  assert.ok(loginSrc.includes('Users') && loginSrc.includes('CalendarCheck') && loginSrc.includes('TrendingUp'), 'Must use appropriate Lucide icons');
});

// Test 5: Right Section Branding & Tagline
runTest('5. Right Section Branding: GymStack Logo & Tagline', () => {
  assert.ok(loginSrc.includes('GymStackLogo'), 'Must render official GymStackLogo');
  assert.ok(loginSrc.includes('showTagline={true}'), 'Must display tagline on logo');
  assert.ok(loginSrc.includes('Your Gym. Everything Connected.'), 'Must include brand tagline');
});

// Test 6: Authentication Form Inputs & Touch Targets
runTest('6. Authentication Form: Inputs with 48px touch targets, autocomplete & password toggle', () => {
  assert.ok(loginSrc.includes('Sign in to your account'), 'Must render login heading');
  assert.ok(loginSrc.includes('Email Address'), 'Must render Email Address input');
  assert.ok(loginSrc.includes('autoComplete="email"'), 'Must support email autocomplete');
  assert.ok(loginSrc.includes('Password'), 'Must render Password input');
  assert.ok(loginSrc.includes('autoComplete="current-password"'), 'Must support password autocomplete');
  assert.ok(loginSrc.includes('min-h-[48px]'), 'Inputs must have minimum 48px touch targets');
  assert.ok(loginSrc.includes('EyeOff') && loginSrc.includes('Eye'), 'Must support password visibility toggle');
  assert.ok(loginSrc.includes('Remember session'), 'Must support Remember session');
  assert.ok(loginSrc.includes('Forgot password?'), 'Must support Forgot password?');
  assert.ok(loginSrc.includes('Sign In to Workspace'), 'Must render Sign In to Workspace button');
});

// Test 7: Mobile Stacked Transition & Elevation
runTest('7. Mobile Architecture: Smooth stacked transition, curved overlap & safe-area insets', () => {
  assert.ok(loginSrc.includes('rounded-t-3xl'), 'Mobile card section must have smooth rounded-t-3xl transition');
  assert.ok(loginSrc.includes('-mt-6') || loginSrc.includes('-mt-8'), 'Must overlap hero smoothly on mobile');
  assert.ok(loginSrc.includes('overflow-x-hidden'), 'Must prevent horizontal scrolling on mobile');
  assert.ok(loginSrc.includes('pb-safe'), 'Must respect mobile safe-area insets');
});

// Test 8: Security Footer & Attributions
runTest('8. Security Footer: Enterprise Partitioning notice, SR CODE LABS attribution & v2.0.0', () => {
  assert.ok(loginSrc.includes('Enterprise Multi-Tenant Security • Strict Tenant Data Partitioning'), 'Must preserve Enterprise Multi-Tenant Security notice');
  assert.ok(loginSrc.includes('Powered by') && loginSrc.includes('SR CODE LABS') && loginSrc.includes('Commercial Gym Management Platform'), 'Must preserve SR CODE LABS attribution');
  assert.ok(loginSrc.includes('v2.0.0'), 'Must preserve v2.0.0 version indicator');
});

// Test 9: Strict Exclusion of Sandbox & Demo Access
runTest('9. Zero Sandbox / Demo Access in Authentication Experience', () => {
  assert.ok(!loginSrc.includes('Or Explore Sandbox'), 'Must NOT contain "Or Explore Sandbox"');
  assert.ok(!loginSrc.includes('Interactive Demo'), 'Must NOT contain "Interactive Demo"');
  assert.ok(!loginSrc.includes('SANDBOX'), 'Must NOT contain "SANDBOX"');
  assert.ok(!loginSrc.includes('handleExploreDemo'), 'Must NOT contain "handleExploreDemo"');
  assert.ok(!loginSrc.includes('enterDemoMode'), 'Must NOT contain "enterDemoMode"');
});

// Test 10: Brand Identity & Wordmark Verification in GymStackLogo
const logoSrc = fs.readFileSync(path.resolve('src/components/common/GymStackLogo.tsx'), 'utf8');

runTest('10. GymStackLogo Component: Full variant displays 3D icon AND complete GymStack wordmark', () => {
  assert.ok(logoSrc.includes("variant === 'full'"), 'Must handle variant="full"');
  assert.ok(logoSrc.includes('/gymstack-logo.png'), 'Must render official 3D neon logo');
  assert.ok(logoSrc.includes('Gym<span'), 'Must render "Gym"');
  assert.ok(logoSrc.includes('>Stack</span>'), 'Must render "Stack"');
  assert.ok(logoSrc.includes('text-[#A855F7]') || logoSrc.includes('text-[#7C3AED]'), 'Must use official purple accent');
  assert.ok(logoSrc.includes('layout?: \'horizontal\' | \'vertical\'') || logoSrc.includes('resolvedLayout'), 'Must support horizontal and vertical layouts');
});

// Test 11: Login Page Integration: Left, Right & Mobile Brand Identity
runTest('11. Login Page Branding: Desktop Left, Desktop Right, and Mobile Hero all display complete GymStack brand', () => {
  assert.ok(loginSrc.includes('GymStackLogo'), 'Login must use GymStackLogo');
  assert.ok(loginSrc.includes('layout="horizontal"'), 'Left branding must use horizontal layout');
  assert.ok(loginSrc.includes('inverted={true}'), 'Left branding must use inverted high-contrast white text for dark hero');
  assert.ok(loginSrc.includes('layout="vertical"'), 'Right branding must use vertical centered layout');
  assert.ok(loginSrc.includes('inverted={false}'), 'Right branding must use dark text for light card');
  assert.ok(loginSrc.includes('showTagline={true}'), 'Right branding must include tagline below wordmark');
});

// Test 12: Mobile-Only Content Optimization (<1024px)
runTest('12. Mobile-Only Content Optimization: Streamlined concise copy on mobile, full copy on desktop', () => {
  // Mobile content (<1024px)
  assert.ok(loginSrc.includes('Manage members. Track attendance. Grow your gym.'), 'Must include concise mobile hero description');
  assert.ok(loginSrc.includes('>Members</span>'), 'Must include concise "Members" feature label on mobile');
  assert.ok(loginSrc.includes('>Attendance</span>'), 'Must include concise "Attendance" feature label on mobile');
  assert.ok(loginSrc.includes('>Growth</span>'), 'Must include concise "Growth" feature label on mobile');
  assert.ok(loginSrc.includes('>Sign in</span>'), 'Must include concise "Sign in" login heading on mobile');
  assert.ok(loginSrc.includes('Access your gym workspace.'), 'Must include concise "Access your gym workspace." description on mobile');

  // Desktop content (≥1024px) strictly preserved
  assert.ok(loginSrc.includes('One Powerful Platform.'), 'Desktop must retain "One Powerful Platform."');
  assert.ok(loginSrc.includes('Manage memberships, track attendance, streamline payments'), 'Desktop must retain full description');
  assert.ok(loginSrc.includes('Manage Members'), 'Desktop must retain "Manage Members"');
  assert.ok(loginSrc.includes('Track Attendance'), 'Desktop must retain "Track Attendance"');
  assert.ok(loginSrc.includes('Grow Your Business'), 'Desktop must retain "Grow Your Business"');
  assert.ok(loginSrc.includes('Sign in to your account'), 'Desktop must retain "Sign in to your account"');
  assert.ok(loginSrc.includes('Sign in with your email and password to access your gym workspace.'), 'Desktop must retain full login description');
});

console.log('\n----------------------------------------------------------------');
console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
console.log('----------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
}
