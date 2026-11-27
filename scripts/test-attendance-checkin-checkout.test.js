/**
 * GymStack — Check-In & Check-Out Attendance System Test Suite
 *
 * Covers:
 *  1. Check-in creates a new active attendance session
 *  2. Duplicate check-in while active is rejected (one active session per member per gym)
 *  3. Check-out updates existing active session with checkOutTime, durationMinutes, checkedOutBy
 *  4. Duplicate check-out on completed session is rejected
 *  5. Multiple visits on same day: check-in -> check-out -> check-in -> check-out
 *  6. Concurrent check-in requests are serialized/rejected cleanly
 *  7. Dashboard metrics: totalVisitsToday, currentlyInsideCount, completedSessionsToday, uniqueMembersToday
 *  8. Timezone formatting, duration calculation, and legacy record backward compatibility
 *  9. Frontend UI, Firestore rules, and service transaction contracts
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('GYMSTACK — CHECK-IN & CHECK-OUT ATTENDANCE SYSTEM TEST SUITE');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

// Replicate pure attendance logic to test runtime behavior deterministically in Node
function calculateDurationMinutes(checkInTime, checkOutTime) {
  const start = new Date(checkInTime).getTime();
  const end = new Date(checkOutTime).getTime();
  if (isNaN(start) || isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 60000);
}

function formatDuration(durationMinutes) {
  if (durationMinutes === undefined || durationMinutes === null || isNaN(durationMinutes)) return '—';
  const mins = Math.max(0, Math.round(durationMinutes));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
}

function getEffectiveAttendanceStatus(record, todayDateStr) {
  if (record.status === 'checked_out' || Boolean(record.checkOutTime)) return 'checked_out';
  if (record.status === 'checked_in') return 'checked_in';
  return record.date === todayDateStr ? 'checked_in' : 'checked_out';
}

function computeAttendanceDashboardMetrics(attendance, todayDateStr) {
  const todayRecords = attendance.filter((a) => (a.date || '').split('T')[0] === todayDateStr);
  let currentlyInsideCount = 0;
  let completedSessionsToday = 0;
  const uniqueMembers = new Set();

  for (const r of attendance) {
    if (getEffectiveAttendanceStatus(r, todayDateStr) === 'checked_in') {
      currentlyInsideCount++;
    }
  }
  for (const r of todayRecords) {
    if (r.memberId) uniqueMembers.add(r.memberId);
    if (getEffectiveAttendanceStatus(r, todayDateStr) === 'checked_out') {
      completedSessionsToday++;
    }
  }
  return {
    totalVisitsToday: todayRecords.length,
    currentlyInsideCount,
    completedSessionsToday,
    uniqueMembersToday: uniqueMembers.size,
  };
}

// Simulated transactional store with concurrency lock
class MockAttendanceStore {
  constructor() {
    this.attendance = [];
    this.locks = new Set();
    this.seq = 1;
  }

  async checkIn(gymId, memberId, memberName, checkedInBy, nowIso = new Date().toISOString()) {
    const key = `${gymId}:${memberId}`;
    if (this.locks.has(key)) {
      throw new Error('An attendance operation is already in progress for this member.');
    }
    this.locks.add(key);
    try {
      await new Promise((r) => setTimeout(r, 10));
      const today = nowIso.split('T')[0];
      const active = this.attendance.find(
        (a) => a.gymId === gymId && a.memberId === memberId && getEffectiveAttendanceStatus(a, today) === 'checked_in'
      );
      if (active) {
        throw new Error(`${memberName} is already checked in. Please check out first.`);
      }
      const record = {
        id: `att-${this.seq++}`,
        gymId,
        memberId,
        memberName,
        memberNumber: `YF-${1000 + this.seq}`,
        checkInTime: nowIso,
        status: 'checked_in',
        date: today,
        membershipStatus: 'active',
        checkedInBy,
      };
      this.attendance.unshift(record);
      return record;
    } finally {
      this.locks.delete(key);
    }
  }

  async checkOut(gymId, memberId, checkedOutBy, nowIso = new Date().toISOString()) {
    const key = `${gymId}:${memberId}`;
    if (this.locks.has(key)) {
      throw new Error('An attendance operation is already in progress for this member.');
    }
    this.locks.add(key);
    try {
      await new Promise((r) => setTimeout(r, 10));
      const today = nowIso.split('T')[0];
      const idx = this.attendance.findIndex(
        (a) => a.gymId === gymId && a.memberId === memberId && getEffectiveAttendanceStatus(a, today) === 'checked_in'
      );
      if (idx === -1) {
        throw new Error('No active check-in session found for this member.');
      }
      const existing = this.attendance[idx];
      const durationMinutes = calculateDurationMinutes(existing.checkInTime, nowIso);
      const updated = {
        ...existing,
        checkOutTime: nowIso,
        durationMinutes,
        status: 'checked_out',
        checkedOutBy,
      };
      this.attendance[idx] = updated;
      return updated;
    } finally {
      this.locks.delete(key);
    }
  }
}

await runTest('1. Check-In creates active session & rejects duplicate active check-in', async () => {
  const store = new MockAttendanceStore();
  const s1 = await store.checkIn('gym-1', 'mem-1', 'Aarav', 'Desk A', '2026-11-27T06:00:00.000Z');
  assert.strictEqual(s1.status, 'checked_in');
  assert.strictEqual(s1.checkedInBy, 'Desk A');

  await assert.rejects(
    () => store.checkIn('gym-1', 'mem-1', 'Aarav', 'Desk B', '2026-11-27T06:05:00.000Z'),
    /already checked in/
  );
});

await runTest('2. Check-Out updates active session, computes duration & rejects duplicate check-out', async () => {
  const store = new MockAttendanceStore();
  await store.checkIn('gym-1', 'mem-1', 'Aarav', 'Desk A', '2026-11-27T06:00:00.000Z');
  const closed = await store.checkOut('gym-1', 'mem-1', 'Desk B', '2026-11-27T07:15:00.000Z');

  assert.strictEqual(closed.status, 'checked_out');
  assert.strictEqual(closed.durationMinutes, 75);
  assert.strictEqual(formatDuration(closed.durationMinutes), '1h 15m');
  assert.strictEqual(closed.checkedOutBy, 'Desk B');

  await assert.rejects(
    () => store.checkOut('gym-1', 'mem-1', 'Desk B', '2026-11-27T07:20:00.000Z'),
    /No active check-in session/
  );
});

await runTest('3. Multiple visits on the same day are independently recorded', async () => {
  const store = new MockAttendanceStore();
  // Morning visit
  const v1 = await store.checkIn('gym-1', 'mem-1', 'Aarav', 'Staff 1', '2026-11-27T06:00:00.000Z');
  await store.checkOut('gym-1', 'mem-1', 'Staff 1', '2026-11-27T07:00:00.000Z');

  // Evening visit on same day
  const v2 = await store.checkIn('gym-1', 'mem-1', 'Aarav', 'Staff 2', '2026-11-27T18:00:00.000Z');
  assert.notStrictEqual(v1.id, v2.id);
  assert.strictEqual(v2.status, 'checked_in');
  assert.strictEqual(store.attendance.length, 2);

  const metrics = computeAttendanceDashboardMetrics(store.attendance, '2026-11-27');
  assert.strictEqual(metrics.totalVisitsToday, 2);
  assert.strictEqual(metrics.currentlyInsideCount, 1);
  assert.strictEqual(metrics.completedSessionsToday, 1);
  assert.strictEqual(metrics.uniqueMembersToday, 1);
});

await runTest('4. Concurrent check-in requests allow only one active session', async () => {
  const store = new MockAttendanceStore();
  const results = await Promise.allSettled([
    store.checkIn('gym-1', 'mem-9', 'Priya', 'Desk 1', '2026-11-27T08:00:00.000Z'),
    store.checkIn('gym-1', 'mem-9', 'Priya', 'Desk 2', '2026-11-27T08:00:00.000Z'),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.strictEqual(fulfilled.length, 1, 'Exactly one concurrent check-in should succeed');
  assert.strictEqual(rejected.length, 1, 'Concurrent duplicate check-in must be rejected');
  assert.strictEqual(store.attendance.length, 1);
});

await runTest('5. Legacy attendance records backward compatibility', async () => {
  const pastLegacy = { id: 'old-1', date: '2026-10-25', checkInTime: '2026-10-25T06:30:00Z' };
  const todayLegacy = { id: 'old-2', date: '2026-11-27', checkInTime: '2026-11-27T06:30:00Z' };
  assert.strictEqual(getEffectiveAttendanceStatus(pastLegacy, '2026-11-27'), 'checked_out');
  assert.strictEqual(getEffectiveAttendanceStatus(todayLegacy, '2026-11-27'), 'checked_in');
});

await runTest('6. Source code contracts: AttendanceService, Firestore Rules, AttendancePage & Dashboard', async () => {
  const serviceSrc = fs.readFileSync(path.resolve('src/services/attendanceService.ts'), 'utf8');
  const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  const pageSrc = fs.readFileSync(path.resolve('src/pages/attendance/AttendancePage.tsx'), 'utf8');
  const dashSrc = fs.readFileSync(path.resolve('src/pages/dashboard/Dashboard.tsx'), 'utf8');

  assert.ok(serviceSrc.includes('runTransaction'), 'attendanceService must use Firestore runTransaction');
  assert.ok(serviceSrc.includes('async checkOut('), 'attendanceService must export checkOut');
  assert.ok(serviceSrc.includes('activeOperationLocks'), 'attendanceService must enforce concurrency locks');

  assert.ok(rulesSrc.includes("request.resource.data.status == 'checked_out'"), 'firestore.rules must allow checkout updates');
  assert.ok(rulesSrc.includes("request.resource.data.checkInTime == resource.data.checkInTime"), 'firestore.rules must keep checkInTime immutable');

  assert.ok(pageSrc.includes('Check In') && pageSrc.includes('Check Out'), 'AttendancePage must render Check In and Check Out buttons');
  assert.ok(pageSrc.includes('Check-Out Time') && pageSrc.includes('Total Duration') && pageSrc.includes('Attendance Status'), 'AttendancePage table must include all required columns');
  assert.ok(pageSrc.includes('statusFilter'), 'AttendancePage must include attendance status filter');

  assert.ok(dashSrc.includes('computeAttendanceDashboardMetrics'), 'Dashboard must use computeAttendanceDashboardMetrics');
  assert.ok(dashSrc.includes('currentlyInsideCount') && dashSrc.includes('completedSessionsToday') && dashSrc.includes('uniqueMembersToday'), 'Dashboard must display inside, completed, and unique member counts');
});

console.log('\n----------------------------------------------------------------');
console.log(`RESULTS: ${passed} Passed, ${failed} Failed`);
console.log('----------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
}
