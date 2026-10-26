/**
 * SR CODE LABS FitCore Gym Management SaaS
 * Firestore Rules Unit Test Suite for Firebase Local Emulator
 * 
 * Execution Requirements:
 * 1. Java JRE 11+ installed on host
 * 2. firebase-tools & @firebase/rules-unit-testing (installed in package.json)
 * 3. Command: npx firebase emulators:exec "node scripts/test-firestore-rules-emulator.test.js"
 */

import fs from 'fs';
import path from 'path';
import net from 'net';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';

const PROJECT_ID = 'sr-code-labs-gym-saas-test';
const RULES_PATH = path.resolve('firestore.rules');
const HOST = process.env.FIRESTORE_EMULATOR_HOST ? process.env.FIRESTORE_EMULATOR_HOST.split(':')[0] : '127.0.0.1';
const PORT = process.env.FIRESTORE_EMULATOR_HOST ? parseInt(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1], 10) : 8080;

function checkEmulatorPort(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function runEmulatorTestSuite() {
  console.log('================================================================');
  console.log('SR CODE LABS FITCORE — FIRESTORE EMULATOR TEST SUITE');
  console.log('================================================================');
  console.log(`Checking Firestore Emulator connection at ${HOST}:${PORT}...`);

  const isAvailable = await checkEmulatorPort(HOST, PORT);
  if (!isAvailable) {
    console.error(`\n❌ ERROR: Firestore Emulator is NOT reachable at ${HOST}:${PORT}.`);
    console.error('The Firebase Emulator Suite could not be reached.');
    console.error('\nRoot Cause:');
    console.error('1. The Cloud Firestore Emulator jar requires a Java Runtime Environment (Java 11+).');
    console.error('2. Java is not currently installed on this Windows host.');
    console.error('3. When executing "npx firebase emulators:start --only firestore", Firebase CLI reports:');
    console.error('   "Error: Could not spawn `java -version`. Please make sure Java is installed and on your system PATH."');
    console.error('\nTo run this test suite against the live Firebase Emulator:');
    console.error('  1. Install OpenJDK 11 or higher (e.g., via Eclipse Temurin or Microsoft OpenJDK).');
    console.error('  2. Verify Java with: java -version');
    console.error('  3. Run: npx firebase emulators:exec "node scripts/test-firestore-rules-emulator.test.js"');
    console.error('================================================================');
    process.exitCode = 1;
    return;
  }

  console.log('✔ Connected to Firestore Emulator. Loading rules and seeding environment...\n');

  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: HOST,
      port: PORT,
    },
  });

  try {
    // 1. Seed Test Documents with security rules bypassed
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();

      // Gyms
      await db.doc('gyms/young-fitness').set({
        id: 'young-fitness',
        name: 'Young Fitness Center',
        tagline: 'Get fit today',
        address: '123 Main St',
        city: 'Metropolis',
        state: 'NY',
        pincode: '10001',
        phone: '5551234567',
        email: 'info@youngfitness.com',
        taxNumber: 'TAX12345',
        receiptPrefix: 'YF-',
        memberPrefix: 'MEM-',
        subscriptionStatus: 'active',
        subscriptionPlan: 'pro',
        ownerUid: 'uid-owner-yf',
        createdAt: '2026-01-01T00:00:00Z',
      });

      await db.doc('gyms/young-zone-fitness').set({
        id: 'young-zone-fitness',
        name: 'Young Zone Fitness',
        subscriptionStatus: 'active',
        subscriptionPlan: 'starter',
        ownerUid: 'uid-owner-yz',
        createdAt: '2026-01-01T00:00:00Z',
      });

      // System Credentials
      await db.doc('system_auth_credentials/YF-TR-001').set({
        username: 'YF-TR-001',
        gymId: 'young-fitness',
        hash: 'seed-hash',
        salt: 'seed-salt',
      });

      // User profiles
      await db.doc('users/uid-owner-yf').set({
        uid: 'uid-owner-yf',
        email: 'owner@youngfitness.com',
        role: 'owner',
        gymId: 'young-fitness',
        status: 'active',
        isActive: true,
      });

      await db.doc('users/uid-manager-yf').set({
        uid: 'uid-manager-yf',
        email: 'manager@youngfitness.com',
        role: 'manager',
        gymId: 'young-fitness',
        status: 'active',
        isActive: true,
      });

      await db.doc('users/uid-trainer-yf').set({
        uid: 'uid-trainer-yf',
        email: 'trainer@youngfitness.com',
        role: 'trainer',
        trainerId: 'YF-TR-001',
        gymId: 'young-fitness',
        status: 'active',
        isActive: true,
      });

      await db.doc('users/uid-staff-yf').set({
        uid: 'uid-staff-yf',
        email: 'staff@youngfitness.com',
        role: 'staff',
        gymId: 'young-fitness',
        status: 'active',
        isActive: true,
      });

      await db.doc('users/uid-inactive-yf').set({
        uid: 'uid-inactive-yf',
        email: 'inactive@youngfitness.com',
        role: 'trainer',
        gymId: 'young-fitness',
        status: 'inactive',
        isActive: false,
      });

      await db.doc('users/uid-trainer-yz').set({
        uid: 'uid-trainer-yz',
        email: 'trainer@youngzone.com',
        role: 'trainer',
        trainerId: 'YZ-TR-001',
        gymId: 'young-zone-fitness',
        status: 'active',
        isActive: true,
      });

      // Seed baseline items
      await db.doc('gyms/young-fitness/members/mem-1').set({
        id: 'mem-1',
        gymId: 'young-fitness',
        fullName: 'John Doe',
        phone: '1234567890',
        status: 'active',
        memberNumber: 'MEM-001',
        createdAt: '2026-01-01T00:00:00Z',
      });

      await db.doc('gyms/young-fitness/plans/plan-1').set({
        id: 'plan-1',
        gymId: 'young-fitness',
        name: 'Monthly Pro',
        price: 50,
        durationDays: 30,
        createdAt: '2026-01-01T00:00:00Z',
      });

      await db.doc('gyms/young-fitness/memberships/mbr-1').set({
        id: 'mbr-1',
        gymId: 'young-fitness',
        memberId: 'mem-1',
        planId: 'plan-1',
        startDate: '2026-01-01',
        endDate: '2026-02-01',
        price: 50,
        status: 'active',
        createdAt: '2026-01-01T00:00:00Z',
      });

      await db.doc('gyms/young-fitness/attendance/att-1').set({
        id: 'att-1',
        gymId: 'young-fitness',
        memberId: 'mem-1',
        date: '2026-01-01',
        checkInTime: '08:00',
      });

      await db.doc('gyms/young-fitness/payments/pay-1').set({
        id: 'pay-1',
        gymId: 'young-fitness',
        receiptNumber: 'YF-001',
        memberId: 'mem-1',
        amount: 50,
        paymentMethod: 'cash',
        status: 'paid',
        date: '2026-01-01',
      });

      await db.doc('gyms/young-fitness/expenses/exp-1').set({
        id: 'exp-1',
        gymId: 'young-fitness',
        title: 'Cleaning Supplies',
        amount: 30,
        category: 'cleaning',
      });

      await db.doc('gyms/young-fitness/staff/stf-1').set({
        id: 'stf-1',
        gymId: 'young-fitness',
        fullName: 'Front Desk Lead',
        phone: '9988776655',
      });
    });

    console.log('Running test assertions against Firestore Rules...\n');

    let passed = 0;
    let failed = 0;

    async function testCase(name, promise, expectSuccess) {
      try {
        if (expectSuccess) {
          await assertSucceeds(promise);
          console.log(`✔ [PASS] ${name}`);
        } else {
          await assertFails(promise);
          console.log(`✔ [PASS] ${name} (Properly Denied)`);
        }
        passed++;
      } catch (err) {
        console.error(`❌ [FAIL] ${name}: ${err.message}`);
        failed++;
      }
    }

    const unauthed = testEnv.unauthenticatedContext().firestore();
    const trainerYf = testEnv.authenticatedContext('uid-trainer-yf').firestore();
    const trainerYz = testEnv.authenticatedContext('uid-trainer-yz').firestore();
    const ownerYf = testEnv.authenticatedContext('uid-owner-yf').firestore();
    const staffYf = testEnv.authenticatedContext('uid-staff-yf').firestore();
    const inactiveUser = testEnv.authenticatedContext('uid-inactive-yf').firestore();

    // 1. Unauthenticated & Inactive Access
    await testCase('Unauthenticated access blocked', unauthed.doc('gyms/young-fitness/members/mem-1').get(), false);
    await testCase('Inactive user access blocked', inactiveUser.doc('gyms/young-fitness/members/mem-1').get(), false);

    // 2. Trainer Access to All Gym-Level Modules
    // Module 1: Members
    await testCase('Trainer: Read member in assigned gym', trainerYf.doc('gyms/young-fitness/members/mem-1').get(), true);
    await testCase('Trainer: Create member in assigned gym', trainerYf.doc('gyms/young-fitness/members/mem-2').set({
      id: 'mem-2',
      gymId: 'young-fitness',
      fullName: 'Alice Smith',
      phone: '9876543210',
      status: 'active',
      memberNumber: 'MEM-002',
      createdAt: '2026-01-02T00:00:00Z',
    }), true);
    await testCase('Trainer: Update member in assigned gym', trainerYf.doc('gyms/young-fitness/members/mem-1').update({
      fullName: 'John Updated',
      status: 'active',
      phone: '1234567890',
      memberNumber: 'MEM-001',
    }), true);
    await testCase('Trainer: Delete member in assigned gym', trainerYf.doc('gyms/young-fitness/members/mem-2').delete(), true);

    // Module 2: Attendance
    await testCase('Trainer: Read attendance in assigned gym', trainerYf.doc('gyms/young-fitness/attendance/att-1').get(), true);
    await testCase('Trainer: Check-in member (create attendance)', trainerYf.doc('gyms/young-fitness/attendance/att-2').set({
      id: 'att-2',
      gymId: 'young-fitness',
      memberId: 'mem-1',
      date: '2026-01-02',
      checkInTime: '09:00',
    }), true);
    await testCase('Trainer: Delete attendance record in assigned gym', trainerYf.doc('gyms/young-fitness/attendance/att-2').delete(), true);
    await testCase('Attendance immutability: Cannot update check-in timestamp', trainerYf.doc('gyms/young-fitness/attendance/att-1').update({
      checkInTime: '10:00',
    }), false);

    // Module 3: Workout / Membership Plans
    await testCase('Trainer: Read workout plan in assigned gym', trainerYf.doc('gyms/young-fitness/plans/plan-1').get(), true);
    await testCase('Trainer: Create workout plan in assigned gym', trainerYf.doc('gyms/young-fitness/plans/plan-2').set({
      id: 'plan-2',
      gymId: 'young-fitness',
      name: 'Cardio Blast',
      price: 40,
      durationDays: 14,
      createdAt: '2026-01-02T00:00:00Z',
    }), true);
    await testCase('Trainer: Update workout plan in assigned gym', trainerYf.doc('gyms/young-fitness/plans/plan-1').update({
      price: 60,
    }), true);
    await testCase('Trainer: Delete workout plan in assigned gym', trainerYf.doc('gyms/young-fitness/plans/plan-2').delete(), true);

    // Module 4: Billing / Memberships
    await testCase('Trainer: Read billing memberships in assigned gym', trainerYf.doc('gyms/young-fitness/memberships/mbr-1').get(), true);
    await testCase('Trainer: Create billing membership in assigned gym', trainerYf.doc('gyms/young-fitness/memberships/mbr-2').set({
      id: 'mbr-2',
      gymId: 'young-fitness',
      memberId: 'mem-1',
      planId: 'plan-1',
      startDate: '2026-02-01',
      endDate: '2026-03-01',
      price: 50,
      status: 'active',
      createdAt: '2026-02-01T00:00:00Z',
    }), true);
    await testCase('Trainer: Update billing membership in assigned gym', trainerYf.doc('gyms/young-fitness/memberships/mbr-1').update({
      status: 'expired',
      price: 50,
    }), true);
    await testCase('Trainer: Delete billing membership in assigned gym', trainerYf.doc('gyms/young-fitness/memberships/mbr-2').delete(), true);

    // Module 5: Payments
    await testCase('Trainer: Read payments in assigned gym', trainerYf.doc('gyms/young-fitness/payments/pay-1').get(), true);
    await testCase('Trainer: Record payment in assigned gym', trainerYf.doc('gyms/young-fitness/payments/pay-2').set({
      id: 'pay-2',
      gymId: 'young-fitness',
      receiptNumber: 'YF-002',
      memberId: 'mem-1',
      amount: 60,
      paymentMethod: 'upi',
      status: 'paid',
      date: '2026-01-02',
    }), true);

    // Module 6: Facility Settings (Trainer Restricted)
    await testCase('Trainer: Read assigned gym profile', trainerYf.doc('gyms/young-fitness').get(), true);
    await testCase('Trainer: Update gym facility settings (Denied)', trainerYf.doc('gyms/young-fitness').update({
      tagline: 'Stronger Every Day',
      phone: '5559876543',
      receiptPrefix: 'YF2-',
    }), false);
    await testCase('Owner: Update gym facility settings (Allowed)', ownerYf.doc('gyms/young-fitness').update({
      tagline: 'Stronger Every Day',
      phone: '5559876543',
      receiptPrefix: 'YF2-',
    }), true);

    // Module 7: Operating Expenses (Trainer Restricted)
    await testCase('Trainer: Read operating expenses in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/expenses/exp-1').get(), false);
    await testCase('Trainer: Create operating expense in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/expenses/exp-2').set({
      id: 'exp-2',
      gymId: 'young-fitness',
      title: 'Dumbbell Set 10-25kg',
      amount: 150,
      category: 'equipment',
    }), false);
    await testCase('Trainer: Update operating expense in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/expenses/exp-1').update({
      amount: 45,
    }), false);
    await testCase('Trainer: Delete operating expense in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/expenses/exp-2').delete(), false);
    await testCase('Owner: Read operating expenses in assigned gym (Allowed)', ownerYf.doc('gyms/young-fitness/expenses/exp-1').get(), true);

    // Module 8: Staff & Trainer Management (Trainer Restricted)
    await testCase('Trainer: Read staff team in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/staff/stf-1').get(), false);
    await testCase('Trainer: Add staff member in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/staff/stf-2').set({
      id: 'stf-2',
      gymId: 'young-fitness',
      fullName: 'Assistant Trainer',
      phone: '1122334455',
    }), false);
    await testCase('Trainer: Update staff member in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/staff/stf-1').update({
      fullName: 'Lead Operations',
    }), false);
    await testCase('Trainer: Delete staff member in assigned gym (Denied)', trainerYf.doc('gyms/young-fitness/staff/stf-2').delete(), false);
    await testCase('Owner: Read staff team in assigned gym (Allowed)', ownerYf.doc('gyms/young-fitness/staff/stf-1').get(), true);

    // 3. Immutability & Protection Constraints
    await testCase('Financial Immutability: Trainer modifying payment record (Denied)', trainerYf.doc('gyms/young-fitness/payments/pay-1').update({
      amount: 10,
    }), false);
    await testCase('Financial Immutability: Trainer deleting payment record (Denied)', trainerYf.doc('gyms/young-fitness/payments/pay-1').delete(), false);
    await testCase('Financial Immutability: Owner modifying payment record (Denied)', ownerYf.doc('gyms/young-fitness/payments/pay-1').update({
      amount: 10,
    }), false);
    await testCase('Financial Immutability: Owner deleting payment record (Denied)', ownerYf.doc('gyms/young-fitness/payments/pay-1').delete(), false);

    // Platform Subscription Fields Protection
    await testCase('Platform Security: Trainer altering subscriptionStatus (Denied)', trainerYf.doc('gyms/young-fitness').update({
      subscriptionStatus: 'lifetime',
    }), false);
    await testCase('Platform Security: Trainer altering subscriptionPlan (Denied)', trainerYf.doc('gyms/young-fitness').update({
      subscriptionPlan: 'enterprise',
    }), false);
    await testCase('Platform Security: Trainer altering ownerUid (Denied)', trainerYf.doc('gyms/young-fitness').update({
      ownerUid: 'uid-trainer-yf',
    }), false);
    await testCase('Platform Security: Trainer altering gym code (Denied)', trainerYf.doc('gyms/young-fitness').update({
      code: 'YF-HACKED',
    }), false);
    await testCase('Platform Security: Owner altering subscriptionStatus (Denied)', ownerYf.doc('gyms/young-fitness').update({
      subscriptionStatus: 'lifetime',
    }), false);

    // Cross-Gym Tenant Isolation
    await testCase('Tenant Isolation: Young Fitness trainer reading Young Zone Fitness members (Denied)', trainerYf.doc('gyms/young-zone-fitness/members/mem-yz').get(), false);
    await testCase('Tenant Isolation: Young Fitness trainer creating member in Young Zone Fitness (Denied)', trainerYf.doc('gyms/young-zone-fitness/members/mem-breach').set({
      id: 'mem-breach',
      gymId: 'young-zone-fitness',
      fullName: 'Intruder',
      phone: '1112223333',
      status: 'active',
    }), false);
    await testCase('Tenant Isolation: Young Fitness trainer modifying Young Zone Fitness settings (Denied)', trainerYf.doc('gyms/young-zone-fitness').update({
      name: 'Hacked Gym',
    }), false);
    await testCase('Tenant Isolation: Young Fitness trainer reading Young Zone Fitness expenses (Denied)', trainerYf.doc('gyms/young-zone-fitness/expenses/exp-yz').get(), false);

    // Privilege Escalation & Credential Storage Protection
    await testCase('Privilege Escalation: Trainer changing their own role to owner (Denied)', trainerYf.doc('users/uid-trainer-yf').update({
      role: 'owner',
    }), false);
    await testCase('Privilege Escalation: Trainer changing their assigned gymId (Denied)', trainerYf.doc('users/uid-trainer-yf').update({
      gymId: 'young-zone-fitness',
    }), false);
    await testCase('Credential Security: Trainer reading system_auth_credentials (Denied)', trainerYf.doc('system_auth_credentials/YF-TR-001').get(), false);
    await testCase('Credential Security: Owner reading system_auth_credentials (Denied)', ownerYf.doc('system_auth_credentials/YF-TR-001').get(), false);
    await testCase('Rate Limit Security: Trainer reading system_rate_limits (Denied)', trainerYf.doc('system_rate_limits/rate_ip_test').get(), false);
    await testCase('Rate Limit Security: Trainer updating system_rate_limits (Denied)', trainerYf.doc('system_rate_limits/rate_ip_test').set({ attempts: 0 }), false);

    console.log('\n================================================================');
    console.log(`EMULATOR TEST RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
    console.log('================================================================');
  } finally {
    await testEnv.cleanup();
  }
}

runEmulatorTestSuite().catch((err) => {
  console.error('Unhandled test execution error:', err);
  process.exitCode = 1;
});
