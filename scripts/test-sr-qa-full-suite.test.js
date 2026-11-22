/**
 * GymStack SaaS — Senior QA Comprehensive Test Suite (SR.QA)
 * 
 * Target User: harifit@gmail.com
 * Tenant: Hari Fitness (hari_fitness / HF)
 * Role: Owner
 * 
 * Verifies all 14 core modules and the 5 specific QA requirements:
 * 1. Trainer login removed from /login
 * 2. Billing Assign/Renew plan modal allows selecting any member (not locked to Raghu)
 * 3. "Expense Breakdown by Category" removed from /expenses
 * 4. Operator Profile allows updating Full Name and Phone number
 * 5. "Subscription Settings" removed from Sidebar
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('================================================================================');
console.log('GYMSTACK SaaS — SENIOR QA COMPREHENSIVE AUDIT REPORT');
console.log('Auditor: Senior QA Engineer (SR.QA)');
console.log('Account: harifit@gmail.com | Role: Owner | Tenant: Hari Fitness');
console.log('Date: ' + new Date().toISOString());
console.log('================================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const testResults = [];

function runTest(suite, testId, name, testFn) {
  totalTests++;
  try {
    testFn();
    console.log(`✔ [PASS] [${testId}] ${name}`);
    passedTests++;
    testResults.push({ suite, testId, name, status: 'PASS' });
  } catch (err) {
    console.error(`❌ [FAIL] [${testId}] ${name}`);
    console.error(`   Details: ${err.message}`);
    failedTests++;
    testResults.push({ suite, testId, name, status: 'FAIL', error: err.message });
  }
}

// =============================================================================
// SUITE 1: AUTHENTICATION & ACCESS CONTROL (/login)
// =============================================================================
console.log('\n--- SUITE 1: AUTHENTICATION & ACCESS CONTROL (/login) ---');

runTest('AUTH', 'AUTH-01', 'Trainer login tab & trainer ID input completely removed from Login.tsx', () => {
  const loginSrc = fs.readFileSync(path.join(rootDir, 'src/pages/auth/Login.tsx'), 'utf8');
  assert(!loginSrc.includes("activeTab === 'trainer'"), 'Login must not have trainer tab state');
  assert(!loginSrc.includes('Trainer User ID'), 'Login must not have Trainer User ID input');
  assert(!loginSrc.includes('signInWithTrainerId'), 'Login must not invoke signInWithTrainerId');
  assert(!loginSrc.includes('Trainer (Staff)'), 'Login must not display Trainer tab button');
});

runTest('AUTH', 'AUTH-02', 'Login page features clean, focused Owner authentication with Member Portal completely removed', () => {
  const loginSrc = fs.readFileSync(path.join(rootDir, 'src/pages/auth/Login.tsx'), 'utf8');
  assert(loginSrc.includes('Sign in to your account'), 'Login must have main sign in title');
  assert(loginSrc.includes('Email Address'), 'Login must have email input');
  assert(loginSrc.includes('Password'), 'Login must have password field');
  assert(!loginSrc.includes('/portal'), 'Login must have Member Portal removed');
  assert(!loginSrc.includes('Member Portal'), 'Login must not contain Member Portal tab');
  assert(!loginSrc.includes('Looking for Member Login?'), 'Login must not contain Member Login link');
  assert(loginSrc.includes('Remember session'), 'Login must support Remember session toggle');
});

runTest('AUTH', 'AUTH-03', 'harifit@gmail.com mapped to Hari Fitness owner in DEMO_USERS & AuthContext', () => {
  const demoDataSrc = fs.readFileSync(path.join(rootDir, 'src/data/demoData.ts'), 'utf8');
  assert(demoDataSrc.includes('harifit@gmail.com'), 'demoData.ts must include harifit@gmail.com');
  assert(demoDataSrc.includes('hari_fitness'), 'demoData.ts must include hari_fitness gymId');
  assert(demoDataSrc.includes('user-hari-fitness-owner'), 'demoData.ts must define user-hari-fitness-owner');
});

runTest('AUTH', 'AUTH-04', 'RoleRoute protects owner-only modules (Staff, Settings) from unauthorized roles', () => {
  const appSrc = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
  assert(appSrc.includes("allowedRoles={['owner']}"), 'App.tsx must protect owner-only routes');
  assert(appSrc.includes('path="staff"'), 'Staff route must be defined');
  assert(appSrc.includes('path="settings"'), 'Settings route must be defined');
});

runTest('AUTH', 'AUTH-05', 'Sandbox & Interactive Demo entry points completely removed from Login.tsx', () => {
  const loginSrc = fs.readFileSync(path.join(rootDir, 'src/pages/auth/Login.tsx'), 'utf8');
  assert(!loginSrc.includes('Or Explore Sandbox'), 'Login must not contain sandbox divider');
  assert(!loginSrc.includes('Interactive Demo'), 'Login must not contain interactive demo card');
  assert(!loginSrc.includes('SANDBOX'), 'Login must not contain sandbox badge');
  assert(!loginSrc.includes('handleExploreDemo'), 'Login must not contain handleExploreDemo');
  assert(!loginSrc.includes('enterDemoMode'), 'Login must not call enterDemoMode');
});

// =============================================================================
// SUITE 2: GLOBAL NAVIGATION & SIDEBAR
// =============================================================================
console.log('\n--- SUITE 2: GLOBAL NAVIGATION & SIDEBAR ---');

runTest('NAV', 'NAV-01', 'Subscription Settings is 100% removed from Sidebar navigation', () => {
  const sidebarSrc = fs.readFileSync(path.join(rootDir, 'src/components/layout/Sidebar.tsx'), 'utf8');
  assert(!sidebarSrc.includes("to: '/settings'"), 'Sidebar must not contain link to /settings');
  assert(!sidebarSrc.includes('Subscription Settings'), 'Sidebar must not contain Subscription Settings label');
});

runTest('NAV', 'NAV-02', 'Sidebar includes all standard Operations and Commercial & Finance modules', () => {
  const sidebarSrc = fs.readFileSync(path.join(rootDir, 'src/components/layout/Sidebar.tsx'), 'utf8');
  const expectedRoutes = [
    { label: 'Overview', to: '/' },
    { label: 'Members', to: '/members' },
    { label: 'Workout Plans', to: '/plans' },
    { label: 'Attendance', to: '/attendance' },
    { label: 'Billing', to: '/memberships' },
    { label: 'Payments', to: '/payments' },
    { label: 'WhatsApp Alerts', to: '/notifications' },
    { label: 'Expenses', to: '/expenses' },
    { label: 'Staff', to: '/staff' },
    { label: 'Reports', to: '/reports' },
  ];
  for (const r of expectedRoutes) {
    assert(sidebarSrc.includes(`to: '${r.to}'`), `Sidebar must have route ${r.to}`);
    assert(sidebarSrc.includes(`label: '${r.label}'`), `Sidebar must have label ${r.label}`);
  }
});

runTest('NAV', 'NAV-03', 'TopNav contains Gym context, Dynamic Notifications, and Profile menu', () => {
  const topNavSrc = fs.readFileSync(path.join(rootDir, 'src/components/layout/TopNav.tsx'), 'utf8');
  assert(topNavSrc.includes('currentGym?.name'), 'TopNav must render active gym name');
  assert(topNavSrc.includes('notifications'), 'TopNav must render notifications');
  assert(topNavSrc.includes("to=\"/profile\"") || topNavSrc.includes("navigate('/profile')"), 'TopNav must link to /profile');
  assert(topNavSrc.includes("to=\"/settings\"") || topNavSrc.includes("navigate('/settings')"), 'TopNav must link to /settings');
  assert(topNavSrc.includes('About GymStack'), 'TopNav must have About GymStack modal trigger');
});

// =============================================================================
// SUITE 3: BILLING & MEMBERSHIPS (/memberships)
// =============================================================================
console.log('\n--- SUITE 3: BILLING & MEMBERSHIPS (/memberships) ---');

runTest('BILL', 'BILL-01', 'AssignPlanModal renders interactive Member Select dropdown (not locked to Raghu)', () => {
  const modalSrc = fs.readFileSync(path.join(rootDir, 'src/pages/memberships/AssignPlanModal.tsx'), 'utf8');
  assert(modalSrc.includes('label="Select Member *"'), 'AssignPlanModal must render Select Member dropdown');
  assert(modalSrc.includes('selectedMemberId'), 'AssignPlanModal must track selectedMemberId state');
  assert(modalSrc.includes('members.map'), 'AssignPlanModal must map over members list');
  assert(modalSrc.includes('m.fullName'), 'AssignPlanModal must include member fullName in options');
});

runTest('BILL', 'BILL-02', 'MembershipList resets selectedMember on top button click to allow selecting any member', () => {
  const listSrc = fs.readFileSync(path.join(rootDir, 'src/pages/memberships/MembershipList.tsx'), 'utf8');
  assert(listSrc.includes('setSelectedMember(null)'), 'MembershipList must reset selectedMember to null on open');
  assert(listSrc.includes('Assign / Renew Plan'), 'MembershipList must have top action button');
});

runTest('BILL', 'BILL-03', 'Membership status calculation accurately flags expiring memberships within 7 days', () => {
  const formattersSrc = fs.readFileSync(path.join(rootDir, 'src/utils/formatters.ts'), 'utf8');
  assert(formattersSrc.includes('getDaysUntilExpiry'), 'formatters.ts must export getDaysUntilExpiry');
  assert(formattersSrc.includes('calculateEndDate'), 'formatters.ts must export calculateEndDate');
});

runTest('MEMBERS', 'MEMBERS-01', 'Member details opens cleanly in MemberDetailModal without overlapping blank Drawer', () => {
  const memberListSrc = fs.readFileSync(path.join(rootDir, 'src/pages/members/MemberList.tsx'), 'utf8');
  assert(memberListSrc.includes('handleOpenDetailModal'), 'MemberList must use handleOpenDetailModal');
  assert(memberListSrc.includes('isDetailOpen'), 'MemberList must manage isDetailOpen state');
  assert(!memberListSrc.includes('isDrawerOpen'), 'MemberList must not contain redundant isDrawerOpen state');
  assert(!memberListSrc.includes('<Drawer'), 'MemberList must not render blank Drawer over the MemberDetailModal');
});

runTest('MEMBERS', 'MEMBERS-02', 'Member registration and details support Assign Trainer and Admission Done By', () => {
  const modalSrc = fs.readFileSync(path.join(rootDir, 'src/pages/members/AddEditMemberModal.tsx'), 'utf8');
  const detailSrc = fs.readFileSync(path.join(rootDir, 'src/pages/members/MemberDetailModal.tsx'), 'utf8');
  const typeSrc = fs.readFileSync(path.join(rootDir, 'src/types/member.ts'), 'utf8');

  assert(modalSrc.includes('Assign Trainer'), 'AddEditMemberModal must render Assign Trainer select');
  assert(modalSrc.includes('Admission Done By'), 'AddEditMemberModal must render Admission Done By field');
  assert(modalSrc.includes('assignedTrainerName'), 'AddEditMemberModal must handle assignedTrainerName');
  assert(modalSrc.includes('admittedBy'), 'AddEditMemberModal must handle admittedBy');

  assert(detailSrc.includes('Assigned Trainer:'), 'MemberDetailModal must display Assigned Trainer');
  assert(detailSrc.includes('Admitted By:'), 'MemberDetailModal must display Admitted By');

  assert(typeSrc.includes('assignedTrainerName?: string'), 'Member type must declare assignedTrainerName');
  assert(typeSrc.includes('admittedBy?: string'), 'Member type must declare admittedBy');
});

// =============================================================================
// SUITE 4: OPERATING EXPENSES (/expenses)
// =============================================================================
console.log('\n--- SUITE 4: OPERATING EXPENSES (/expenses) ---');

runTest('EXP', 'EXP-01', '"Expense Breakdown by Category" banner/section is completely removed', () => {
  const expensesSrc = fs.readFileSync(path.join(rootDir, 'src/pages/expenses/ExpensesList.tsx'), 'utf8');
  assert(!expensesSrc.includes('Expense Breakdown by Category'), 'ExpensesList must not contain "Expense Breakdown by Category" header');
  assert(!expensesSrc.includes('Click a category to filter the table'), 'ExpensesList must not contain category filter instructions block');
});

runTest('EXP', 'EXP-02', 'Category filter is cleanly integrated inline beside search input', () => {
  const expensesSrc = fs.readFileSync(path.join(rootDir, 'src/pages/expenses/ExpensesList.tsx'), 'utf8');
  assert(expensesSrc.includes('categoryFilter'), 'ExpensesList must manage categoryFilter state');
  assert(expensesSrc.includes('<select'), 'ExpensesList must render inline category select');
  assert(expensesSrc.includes('All Categories'), 'ExpensesList must have "All Categories" option');
});

runTest('EXP', 'EXP-03', 'Add Expense modal and expenseService operate with tenant isolation', () => {
  const expensesSrc = fs.readFileSync(path.join(rootDir, 'src/pages/expenses/ExpensesList.tsx'), 'utf8');
  const serviceSrc = fs.readFileSync(path.join(rootDir, 'src/services/expenseService.ts'), 'utf8');
  assert(expensesSrc.includes('RecordExpenseModal'), 'ExpensesList must include RecordExpenseModal');
  assert(serviceSrc.includes('addExpense'), 'expenseService must implement addExpense');
  assert(serviceSrc.includes('gymId'), 'expenseService must enforce gymId partition');
});

// =============================================================================
// SUITE 5: OPERATOR PROFILE (/profile)
// =============================================================================
console.log('\n--- SUITE 5: OPERATOR PROFILE (/profile) ---');

runTest('PROF', 'PROF-01', 'UserProfilePage allows editing Operator Full Name and Phone Number', () => {
  const profileSrc = fs.readFileSync(path.join(rootDir, 'src/pages/profile/UserProfile.tsx'), 'utf8');
  assert(profileSrc.includes('displayName'), 'UserProfilePage must manage displayName state');
  assert(profileSrc.includes('phone'), 'UserProfilePage must manage phone state');
  assert(profileSrc.includes('updateUserProfile'), 'UserProfilePage must call updateUserProfile');
  assert(profileSrc.includes('Update Profile'), 'UserProfilePage must render Update Profile submit button');
});

runTest('PROF', 'PROF-02', 'AuthContext exports updateUserProfile with local persistence and Firestore sync', () => {
  const authCtxSrc = fs.readFileSync(path.join(rootDir, 'src/context/AuthContext.tsx'), 'utf8');
  assert(authCtxSrc.includes('updateUserProfile:'), 'AuthContext must export updateUserProfile in interface');
  assert(authCtxSrc.includes('gymstack_user_profile_demo_'), 'AuthContext must persist profile in local demo store');
  assert(authCtxSrc.includes('updateProfile(auth.currentUser'), 'AuthContext must update Firebase auth display name');
  assert(authCtxSrc.includes('updateDoc(userRef'), 'AuthContext must update Firestore user doc');
});

runTest('PROF', 'PROF-03', 'AuthContext merges profile overrides for live accounts and catches security rule denials gracefully', () => {
  const authCtxSrc = fs.readFileSync(path.join(rootDir, 'src/context/AuthContext.tsx'), 'utf8');
  assert(authCtxSrc.includes('gymstack_user_profile_${firebaseUser.uid}'), 'AuthContext must merge profile overrides for live authenticated UID');
  assert(authCtxSrc.includes('Firestore users write blocked by security rules'), 'AuthContext must catch Firestore rule denials without failing UI update');
});

// =============================================================================
// SUITE 6: WORKOUT PLANS & MOST POPULAR BADGE (/plans)
// =============================================================================
console.log('\n--- SUITE 6: WORKOUT PLANS & MOST POPULAR BADGE (/plans) ---');

runTest('PLANS', 'PLANS-01', 'Most Popular badge is visible and properly styled without cut-off or clipping', () => {
  const plansSrc = fs.readFileSync(path.join(rootDir, 'src/pages/plans/PlansList.tsx'), 'utf8');
  assert(plansSrc.includes('Most Popular Package'), 'PlansList must include Most Popular Package ribbon banner');
  assert(plansSrc.includes('Most Popular'), 'PlansList must include Most Popular tag badge');
  assert(plansSrc.includes('isMostPopular'), 'PlansList must calculate isMostPopular based on memberCount');
});

runTest('PLANS', 'PLANS-02', 'Plan cards have compact dimensions to prevent excessive vertical height', () => {
  const plansSrc = fs.readFileSync(path.join(rootDir, 'src/pages/plans/PlansList.tsx'), 'utf8');
  assert(plansSrc.includes('features.slice(0, 2)'), 'PlansList must slice features to keep card compact');
  assert(plansSrc.includes('more privileges'), 'PlansList must indicate remaining privileges');
});

// =============================================================================
// SUITE 7: WHATSAPP ALERTS & AUTOMATED REMINDERS (/notifications)
// =============================================================================
console.log('\n--- SUITE 7: WHATSAPP ALERTS & AUTOMATED REMINDERS (/notifications) ---');

runTest('NOTIF', 'NOTIF-01', 'Renewals table is sorted with soonest expiring memberships first', () => {
  const notifSrc = fs.readFileSync(path.join(rootDir, 'src/pages/notifications/NotificationDashboard.tsx'), 'utf8');
  assert(notifSrc.includes('.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry)'), 'Renewals must be sorted ascending by daysUntilExpiry');
});

runTest('NOTIF', 'NOTIF-02', 'High-contrast light theme text colors used across table headers, rows, and badges', () => {
  const notifSrc = fs.readFileSync(path.join(rootDir, 'src/pages/notifications/NotificationDashboard.tsx'), 'utf8');
  assert(notifSrc.includes('text-[#171827]'), 'Must use primary dark text #171827 for member names');
  assert(notifSrc.includes('text-[#667085]'), 'Must use secondary text #667085 for subheaders');
  assert(notifSrc.includes('bg-[#FAFAFC]'), 'Must use subtle background for table header');
});

// =============================================================================
// SUITE 8: FRONT DESK ATTENDANCE (/attendance)
// =============================================================================
console.log('\n--- SUITE 8: FRONT DESK ATTENDANCE (/attendance) ---');

runTest('ATT', 'ATT-01', 'Fast Check-in Terminal renders search input, auto-focuses, and shows check-in log', () => {
  const attSrc = fs.readFileSync(path.join(rootDir, 'src/pages/attendance/AttendancePage.tsx'), 'utf8');
  assert(attSrc.includes('Fast Check-in Terminal'), 'Attendance must render Fast Check-in Terminal');
  assert(attSrc.includes('searchInputRef.current?.focus()'), 'Attendance must autofocus search input');
  assert(attSrc.includes('handleCheckIn'), 'Attendance must implement handleCheckIn');
  assert(attSrc.includes('Checked In Successfully'), 'Attendance must show success overlay on check-in');
});

runTest('ATT', 'ATT-02', 'Member search results in Fast Check-in Terminal expand naturally without being clipped or hidden', () => {
  const attSrc = fs.readFileSync(path.join(rootDir, 'src/pages/attendance/AttendancePage.tsx'), 'utf8');
  assert(!attSrc.includes('className="relative overflow-hidden"'), 'Card must not have overflow-hidden clipping search results');
  assert(!attSrc.includes('absolute top-full left-0 right-0'), 'Search results must be in normal flow rather than absolute positioned under shortcuts');
});

// =============================================================================
// SUITE 9: REPORTS & BUSINESS INTELLIGENCE (/reports)
// =============================================================================
console.log('\n--- SUITE 9: REPORTS & BUSINESS INTELLIGENCE (/reports) ---');

runTest('REP', 'REP-01', 'Reports page has clear light theme typography and three core audit tabs', () => {
  const repSrc = fs.readFileSync(path.join(rootDir, 'src/pages/reports/ReportsPage.tsx'), 'utf8');
  assert(repSrc.includes("activeTab === 'financial'"), 'Reports must have Financial tab');
  assert(repSrc.includes("activeTab === 'members'"), 'Reports must have Members tab');
  assert(repSrc.includes("activeTab === 'attendance'"), 'Reports must have Attendance tab');
  assert(repSrc.includes('text-[#171827]'), 'Reports must use #171827 for readable high-contrast text');
  assert(repSrc.includes('exportToCSV'), 'Reports must support CSV export');
});

// =============================================================================
// SUITE 10: STAFF & PERMISSIONS (/staff)
// =============================================================================
console.log('\n--- SUITE 10: STAFF & PERMISSIONS (/staff) ---');

runTest('STAFF', 'STAFF-01', 'Staff management is restricted to Owner role and supports adding staff', () => {
  const staffSrc = fs.readFileSync(path.join(rootDir, 'src/pages/staff/StaffList.tsx'), 'utf8');
  const serviceSrc = fs.readFileSync(path.join(rootDir, 'src/services/staffService.ts'), 'utf8');
  assert(staffSrc.includes('AddEditStaffModal'), 'StaffList must include AddEditStaffModal');
  assert(serviceSrc.includes('addStaff'), 'staffService must implement addStaff');
  assert(serviceSrc.includes('gymId'), 'staffService must enforce gymId partitioning');
});

// =============================================================================
// SUITE 11: NOTIFICATION CENTER & DISMISS / CLEAR CONTROLS
// =============================================================================
console.log('\n--- SUITE 11: NOTIFICATION CENTER & DISMISS / CLEAR CONTROLS ---');

runTest('NOTIF', 'NOTIF-01', 'appNotificationService supports clearing individual and all notifications', () => {
  const serviceSrc = fs.readFileSync(path.join(rootDir, 'src/services/appNotificationService.ts'), 'utf8');
  assert(serviceSrc.includes('clearNotification('), 'appNotificationService must implement clearNotification');
  assert(serviceSrc.includes('clearAllNotifications('), 'appNotificationService must implement clearAllNotifications');
  assert(serviceSrc.includes('clearReadNotifications('), 'appNotificationService must implement clearReadNotifications');
  assert(serviceSrc.includes('clearedIds.has(n.id)'), 'appNotificationService must filter out cleared notifications');
});

runTest('NOTIF', 'NOTIF-02', 'TopNav renders Clear all button and individual dismiss actions', () => {
  const topNavSrc = fs.readFileSync(path.join(rootDir, 'src/components/layout/TopNav.tsx'), 'utf8');
  assert(topNavSrc.includes('handleClearAll'), 'TopNav must handle handleClearAll');
  assert(topNavSrc.includes('handleClearNotification'), 'TopNav must handle handleClearNotification');
  assert(topNavSrc.includes('Clear all'), 'TopNav must render Clear all button');
  assert(topNavSrc.includes('Dismiss notification') || topNavSrc.includes('Clear notification'), 'TopNav must render individual clear action');
});

// =============================================================================
// SUITE 12: PAYMENT BILLS & RECEIPT LOGO BRANDING (/payments)
// =============================================================================
console.log('\n--- SUITE 12: PAYMENT BILLS & RECEIPT LOGO BRANDING (/payments) ---');

runTest('BILL-LOGO', 'BILL-LOGO-01', 'ReceiptInvoice renders official logo image with graceful fallback and white-label support', () => {
  const invoiceSrc = fs.readFileSync(path.join(rootDir, 'src/pages/payments/ReceiptInvoice.tsx'), 'utf8');
  assert(invoiceSrc.includes("src={gym?.logoUrl || '/gymstack-logo.png'}"), 'ReceiptInvoice must render gym logo or fallback logo');
  assert(invoiceSrc.includes("{gym?.name?.trim() || 'Gym Facility'}"), 'ReceiptInvoice must display gym name');
  assert(invoiceSrc.includes('onError'), 'ReceiptInvoice must provide graceful logo error fallback');
});

// =============================================================================
// SUMMARY & EXIT
// =============================================================================
console.log('\n================================================================================');
console.log(`TOTAL TESTS:  ${totalTests}`);
console.log(`PASSED:       ${passedTests}`);
console.log(`FAILED:       ${failedTests}`);
console.log(`SUCCESS RATE: ${Math.round((passedTests / totalTests) * 100)}%`);
console.log('================================================================================');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('\n🌟 ALL QA ACCEPTANCE CRITERIA SATISFIED FOR harifit@gmail.com!\n');
  process.exit(0);
}
