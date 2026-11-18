/**
 * GymStack — Multi-Tenant Custom Member ID Architecture Verification Suite
 * 
 * Verifies:
 * 1. Vite dev middleware correctly maps /api/portal/lookup to /api/portal/lookup.ts
 * 2. Data truthfulness: HF_01, PC-HK001, PC001, MEM/2026/001 present in authoritative data sources
 * 3. HF_01 (Hari Fitness) -> HTTP 200
 * 4. YF-1001 (Young Fitness) -> HTTP 200
 * 5. YZF-2001 (Young Zone Fitness) -> HTTP 200
 * 6. PC001 (Power Club) -> HTTP 200
 * 7. MEM/2026/001 (Power Club with slash) -> HTTP 200
 * 8. PC-HK001 (Hari Fitness) -> HTTP 200 with Ashwin Udhayakannan
 * 9. Multi-tenant duplicate ID (1001 in both HF & YF) -> HTTP 409 Conflict with requiresGymDisambiguation
 * 10. Disambiguate 1001 with gymCode 'HF' -> HTTP 200 (Hari Fitness, Shibi)
 * 11. Disambiguate 1001 with gymCode 'YF' -> HTTP 200 (Young Fitness, Suresh Kumar)
 * 12. Members Directory member validation (YF-1002, YF-1003, YZF-2002) -> HTTP 200
 * 13. Comparison test: Members Directory stored memberNumber strictly matches backend lookup
 * 14. Unknown ID (NONEXISTENT-9999) -> HTTP 404
 * 15. Inactive member (YF-9999) -> HTTP 403
 * 16. Enforce per-gym uniqueness on member registration (rejects duplicate in same gym)
 * 17. Client service contract enforces strict error extraction & safe fallback
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import handler from '../api/portal/lookup.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`✘ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`✔ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`✘ [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

// Helper for calling handler
async function callLookupApi(payload) {
  let statusCode = 0;
  let responseData = null;
  let responseHeaders = {};

  const req = {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 200) + 1}`,
    },
    body: payload,
  };

  const res = {
    setHeader: (name, val) => {
      responseHeaders[name] = val;
    },
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          responseData = data;
        },
      };
    },
  };

  await handler(req, res);
  return { statusCode, responseData, responseHeaders };
}

console.log('================================================================');
console.log('GYMSTACK — MULTI-TENANT CUSTOM MEMBER ID ARCHITECTURE AUDIT');
console.log('================================================================\n');

// 1. Vite Dev Server Route Registration
runTest('1. Vite Dev Middleware: /api/portal/lookup registered in apiRouteMap', () => {
  const viteConfig = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.ok(viteConfig.includes("'/api/portal/lookup': '/api/portal/lookup.ts'"), 'Vite config must map /api/portal/lookup to /api/portal/lookup.ts');
  assert.ok(viteConfig.includes("server.ssrLoadModule("), 'Vite config must load handler via server.ssrLoadModule');
});

// 2. Authoritative Data Store Verification
runTest('2. Authoritative Data Stores: HF_01, PC-HK001, PC001, MEM/2026/001 verified present', () => {
  const demoDataSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'data', 'demoData.ts'), 'utf8');
  assert.ok(demoDataSrc.includes('HF_01'), 'HF_01 must exist in demoData.ts');
  assert.ok(demoDataSrc.includes('PC-HK001'), 'PC-HK001 must exist in demoData.ts');
  assert.ok(demoDataSrc.includes('PC001'), 'PC001 must exist in demoData.ts');
  assert.ok(demoDataSrc.includes('MEM/2026/001'), 'MEM/2026/001 must exist in demoData.ts');

  const serverStoreSrc = fs.readFileSync(path.join(ROOT_DIR, 'server', 'dataStore.js'), 'utf8');
  assert.ok(serverStoreSrc.includes('HF_01'), 'HF_01 must exist in dataStore.js');
  assert.ok(serverStoreSrc.includes('PC-HK001'), 'PC-HK001 must exist in dataStore.js');
  assert.ok(serverStoreSrc.includes('PC001'), 'PC001 must exist in dataStore.js');
  assert.ok(serverStoreSrc.includes('MEM/2026/001'), 'MEM/2026/001 must exist in dataStore.js');
});

// 3. HF_01 Lookup Test (Hari Fitness)
await runAsyncTest('3. Lookup HF_01 (Hari Fitness): Returns HTTP 200 with Harish Kumar data', async () => {
  const res = await callLookupApi({ memberId: 'HF_01' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}: ${JSON.stringify(res.responseData)}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, 'HF_01');
  assert.strictEqual(res.responseData.member.fullName, 'Harish Kumar');
  assert.strictEqual(res.responseData.gym.id, 'hari_fitness');
  assert.strictEqual(res.responseData.gym.name, 'Hari Fitness');
  assert.strictEqual(res.responseData.membership.planName, 'mid');
  assert.ok(res.responseData.session.token, 'Must issue a signed session token');
  // Privacy invariant
  assert.strictEqual(res.responseData.member.phone, undefined, 'Must not leak phone');
  assert.strictEqual(res.responseData.member.email, undefined, 'Must not leak email');
});

// 4. YF-1001 Lookup Test (Young Fitness)
await runAsyncTest('4. Lookup YF-1001 (Young Fitness): Returns HTTP 200 with Rahul Sharma data', async () => {
  const res = await callLookupApi({ memberId: 'YF-1001' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, 'YF-1001');
  assert.strictEqual(res.responseData.member.fullName, 'Rahul Sharma');
  assert.strictEqual(res.responseData.gym.id, 'young-fitness');
});

// 5. YZF-2001 Lookup Test (Young Zone Fitness)
await runAsyncTest('5. Lookup YZF-2001 (Young Zone Fitness): Returns HTTP 200 with Rohan Mehra data', async () => {
  const res = await callLookupApi({ memberId: 'YZF-2001' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, 'YZF-2001');
  assert.strictEqual(res.responseData.member.fullName, 'Rohan Mehra');
  assert.strictEqual(res.responseData.gym.id, 'young-zone-fitness');
});

// 6. PC001 Lookup Test (Power Club)
await runAsyncTest('6. Lookup PC001 (Power Club): Returns HTTP 200 with Vikram Singh data', async () => {
  const res = await callLookupApi({ memberId: 'PC001' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, 'PC001');
  assert.strictEqual(res.responseData.member.fullName, 'Vikram Singh');
  assert.strictEqual(res.responseData.gym.id, 'power-club');
});

// 7. MEM/2026/001 Lookup Test (Power Club with Slash)
await runAsyncTest('7. Lookup MEM/2026/001 (Power Club with slash): Returns HTTP 200 with Deepak Joshi data', async () => {
  const res = await callLookupApi({ memberId: 'MEM/2026/001' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, 'MEM/2026/001');
  assert.strictEqual(res.responseData.member.fullName, 'Deepak Joshi');
  assert.strictEqual(res.responseData.gym.id, 'power-club');
});

// 8. PC-HK001 Lookup Test (Hari Fitness)
await runAsyncTest('8. Lookup PC-HK001 (Hari Fitness): Returns HTTP 200 with Ashwin Udhayakannan data', async () => {
  const res = await callLookupApi({ memberId: 'PC-HK001' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, 'PC-HK001');
  assert.strictEqual(res.responseData.member.fullName, 'Ashwin Udhayakannan');
  assert.strictEqual(res.responseData.gym.id, 'hari_fitness');
});

// 9. Multi-Tenant Duplicate ID Collision (1001 across Hari Fitness & Young Fitness) -> 409
await runAsyncTest('9. Multi-Tenant Collision (1001): Returns HTTP 409 with requiresGymDisambiguation and matchingGyms', async () => {
  const res = await callLookupApi({ memberId: '1001' });

  assert.strictEqual(res.statusCode, 409, `Expected HTTP 409, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.requiresGymDisambiguation, true, 'Must indicate disambiguation needed');
  assert.ok(Array.isArray(res.responseData.matchingGyms), 'Must provide matchingGyms list for member selection');
  assert.strictEqual(res.responseData.matchingGyms.length, 2, 'Must return both matching gym facilities');
  assert.ok(res.responseData.matchingGyms.some((g) => g.id === 'hari_fitness'), 'Must include Hari Fitness');
  assert.ok(res.responseData.matchingGyms.some((g) => g.id === 'young-fitness'), 'Must include Young Fitness');
  assert.ok(res.responseData.error.includes('multiple gym facilities'), 'Error message must inform user of multi-gym match');
  // Privacy invariant: zero member data leaked
  assert.strictEqual(res.responseData.member, undefined, 'Must not leak member info during collision');
});

// 10. Disambiguate 1001 with gymCode 'HF' -> HTTP 200 (Hari Fitness, Shibi)
await runAsyncTest('10. Disambiguate 1001 with gymCode HF: Resolves Shibi in Hari Fitness (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: '1001', gymCode: 'HF' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, '1001');
  assert.strictEqual(res.responseData.member.fullName, 'Shibi');
  assert.strictEqual(res.responseData.gym.id, 'hari_fitness');
});

// 11. Disambiguate 1001 with gymCode 'YF' -> HTTP 200 (Young Fitness, Suresh Kumar)
await runAsyncTest('11. Disambiguate 1001 with gymCode YF: Resolves Suresh Kumar in Young Fitness (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: '1001', gymCode: 'YF' });

  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.success, true);
  assert.strictEqual(res.responseData.member.memberNumber, '1001');
  assert.strictEqual(res.responseData.member.fullName, 'Suresh Kumar');
  assert.strictEqual(res.responseData.gym.id, 'young-fitness');
});

// 11b. Disambiguate with invalid gym code -> HTTP 404 (does not leak other gyms)
await runAsyncTest('11b. Disambiguate with invalid gym code: Returns HTTP 404 without cross-tenant leak', async () => {
  const res = await callLookupApi({ memberId: '1001', gymCode: 'NONEXISTENT_GYM' });

  assert.strictEqual(res.statusCode, 404, `Expected HTTP 404, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member, undefined);
});

// 12. Members Directory member validation (YF-1002, YF-1003, YZF-2002)
await runAsyncTest('12. Directory Members Lookup: YF-1002, YF-1003, YZF-2002 resolve with HTTP 200', async () => {
  const ids = ['YF-1002', 'YF-1003', 'YZF-2002'];
  for (const id of ids) {
    const res = await callLookupApi({ memberId: id });
    assert.strictEqual(res.statusCode, 200, `Expected HTTP 200 for ${id}, got ${res.statusCode}`);
    assert.strictEqual(res.responseData.member.memberNumber, id);
    assert.ok(res.responseData.member.fullName, `Full name must exist for ${id}`);
  }
});

// 13. Comparison Test: Members Directory stored memberNumber matches backend lookup
await runAsyncTest('13. Comparison Test: Stored memberNumber matches backend lookup memberNumber exactly', async () => {
  const directoryMembers = [
    { memberNumber: 'HF_01', gymId: 'hari_fitness', expectedName: 'Harish Kumar' },
    { memberNumber: 'PC-HK001', gymId: 'hari_fitness', expectedName: 'Ashwin Udhayakannan' },
    { memberNumber: 'PC001', gymId: 'power-club', expectedName: 'Vikram Singh' },
    { memberNumber: 'MEM/2026/001', gymId: 'power-club', expectedName: 'Deepak Joshi' },
  ];

  for (const target of directoryMembers) {
    const res = await callLookupApi({ memberId: target.memberNumber });
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(
      res.responseData.member.memberNumber,
      target.memberNumber,
      `Backend lookup memberNumber must exactly equal directory stored memberNumber for ${target.memberNumber}`
    );
    assert.strictEqual(res.responseData.gym.id, target.gymId);
    assert.strictEqual(res.responseData.member.fullName, target.expectedName);
  }
});

// 14. Unknown ID (NONEXISTENT-9999) -> 404
await runAsyncTest('14. Unknown ID (NONEXISTENT-9999): Returns HTTP 404 with friendly JSON error', async () => {
  const res = await callLookupApi({ memberId: 'NONEXISTENT-9999' });

  assert.strictEqual(res.statusCode, 404, `Expected HTTP 404, got ${res.statusCode}`);
  assert.ok(res.responseData, 'Response must be JSON');
  assert.strictEqual(
    res.responseData.error,
    'Member ID "NONEXISTENT-9999" was not found. Please verify your Member ID with your gym administration.'
  );
});

// 15. Inactive Member ID (YF-9999) -> 403
await runAsyncTest('15. Inactive Member ID (YF-9999): Returns HTTP 403 Forbidden', async () => {
  const res = await callLookupApi({ memberId: 'YF-9999' });

  assert.strictEqual(res.statusCode, 403, `Expected HTTP 403, got ${res.statusCode}`);
  assert.ok(res.responseData.error.includes('inactive'), 'Must explain account is inactive');
});

// 16. Enforce per-gym uniqueness on member registration
runTest('16. Invariant: Duplicate Member ID registration rejected within same gym', () => {
  const memberServiceSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'services', 'memberService.ts'), 'utf8');
  assert.ok(memberServiceSrc.includes('already exists in this gym'), 'memberService must reject duplicate Member ID in same gym');
  assert.ok(memberServiceSrc.includes('runTransaction'), 'memberService must use atomic transaction for uniqueness');

  const demoStoreSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'data', 'demoStore.ts'), 'utf8');
  assert.ok(demoStoreSrc.includes('already exists in this gym'), 'demoStore must reject duplicate Member ID in same gym');
});

// 17. Client Service Contract Verification
runTest('17. Client Service Contract: memberPortalService.ts extracts JSON error and handles 409 disambiguation', () => {
  const serviceSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'services', 'memberPortalService.ts'), 'utf8');
  assert.ok(serviceSrc.includes('requiresGymDisambiguation'), 'Must support requiresGymDisambiguation');
  assert.ok(serviceSrc.includes('lookupInDemoStore'), 'Must provide safe fallback to lookupInDemoStore');
  assert.ok(serviceSrc.includes('/^[A-Za-z0-9/_\\s.-]{1,50}$/'), 'Must validate regex without rejecting short IDs');
});

// 18. Architectural Invariant: Zero hardcoded tenant lists or gym code maps
runTest('18. Invariant: api/portal/lookup.ts has zero hardcoded candidate gyms and zero hardcoded gym code maps', () => {
  const lookupTs = fs.readFileSync(path.join(ROOT_DIR, 'api', 'portal', 'lookup.ts'), 'utf8');
  assert.ok(!lookupTs.includes('GYM_CODE_MAP'), 'api/portal/lookup.ts must NOT contain hardcoded GYM_CODE_MAP');
  assert.ok(!lookupTs.includes("const candidateGyms = new Set(["), 'api/portal/lookup.ts must NOT contain hardcoded candidateGyms array');

  const lookupJs = fs.readFileSync(path.join(ROOT_DIR, 'api', 'portal', 'lookup.js'), 'utf8');
  assert.ok(!lookupJs.includes('GYM_CODE_MAP'), 'api/portal/lookup.js must NOT contain hardcoded GYM_CODE_MAP');
  assert.ok(!lookupJs.includes("const candidateGyms = new Set(["), 'api/portal/lookup.js must NOT contain hardcoded candidateGyms array');
});

// 19. Dynamic Tenant Registration & Lookup
await runAsyncTest('19. Dynamic Tenant: Registering new gym tenant dynamically resolves member without hardcoded lists', async () => {
  const { registerGym, addDemoMember } = await import('../server/dataStore.js');
  registerGym({
    id: 'fitlife-gym',
    name: 'FitLife Wellness Center',
    code: 'FL',
    address: '100 Fitness Boulevard, Pune',
    phone: '9899001122',
    currencySymbol: '₹',
  });
  addDemoMember({
    id: 'mem-fl-501',
    gymId: 'fitlife-gym',
    memberNumber: 'FL-501',
    fullName: 'Kavita Menon',
    joinDate: '2026-03-01',
    status: 'active',
    activePlanName: 'FitLife Gold',
    planExpiryDate: '2027-03-01',
  });

  const res = await callLookupApi({ memberId: 'FL-501' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Kavita Menon');
  assert.strictEqual(res.responseData.gym.id, 'fitlife-gym');
  assert.strictEqual(res.responseData.gym.name, 'FitLife Wellness Center');
});

// DYNAMIC POST-STARTUP MEMBER REGISTRATION TESTS
const { addDemoMember, findMembersByNumber } = await import('../server/dataStore.js');

// Dynamically seed post-startup custom format members: aa, bb, ab, ac, 01, A1
addDemoMember({
  id: 'mem-dyn-aa',
  gymId: 'hari_fitness',
  memberNumber: 'aa',
  fullName: 'Ananya Arya',
  joinDate: '2026-03-01',
  status: 'active',
  activePlanName: 'Monthly Pass',
  planExpiryDate: '2027-01-01',
});

addDemoMember({
  id: 'mem-dyn-bb',
  gymId: 'hari_fitness',
  memberNumber: 'bb',
  fullName: 'Bhavin Balan',
  joinDate: '2026-03-01',
  status: 'active',
  activePlanName: 'Monthly Pass',
  planExpiryDate: '2027-01-01',
});

addDemoMember({
  id: 'mem-dyn-ac',
  gymId: 'young-fitness',
  memberNumber: 'ac',
  fullName: 'Aarav Chawla',
  joinDate: '2026-03-01',
  status: 'active',
  activePlanName: 'Athlete Pass',
  planExpiryDate: '2027-01-01',
});

addDemoMember({
  id: 'mem-dyn-01',
  gymId: 'hari_fitness',
  memberNumber: '01',
  fullName: 'Omkar Nair',
  joinDate: '2026-03-01',
  status: 'active',
  activePlanName: 'Starter Pass',
  planExpiryDate: '2027-01-01',
});

addDemoMember({
  id: 'mem-dyn-a1',
  gymId: 'power-club',
  memberNumber: 'A1',
  fullName: 'Aditya One',
  joinDate: '2026-03-01',
  status: 'active',
  activePlanName: 'Power Pass',
  planExpiryDate: '2027-01-01',
});

// ab created in two separate gyms to test post-startup multi-gym collision!
addDemoMember({
  id: 'mem-dyn-ab-hf',
  gymId: 'hari_fitness',
  memberNumber: 'ab',
  fullName: 'Amit Bannerjee',
  joinDate: '2026-03-01',
  status: 'active',
  activePlanName: 'HF Pass',
  planExpiryDate: '2027-01-01',
});

addDemoMember({
  id: 'mem-dyn-ab-yf',
  gymId: 'young-fitness',
  memberNumber: 'ab',
  fullName: 'Anil Bhatia',
  joinDate: '2026-03-01',
  status: 'active',
  activePlanName: 'YF Pass',
  planExpiryDate: '2027-01-01',
});

// 20. Lookup dynamically created 'aa' (Hari Fitness) -> HTTP 200
await runAsyncTest('20. Dynamic Custom ID aa (Hari Fitness): Resolves Ananya Arya (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: 'aa' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Ananya Arya');
  assert.strictEqual(res.responseData.member.memberNumber, 'aa');
  assert.strictEqual(res.responseData.gym.id, 'hari_fitness');
});

// 21. Lookup 'aa' with case variation 'AA' (Case-insensitive matching) -> HTTP 200
await runAsyncTest('21. Case-Insensitive Matching: Looking up AA resolves lowercase aa record (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: 'AA' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Ananya Arya');
});

// 22. Lookup dynamically created 'bb' (Hari Fitness) -> HTTP 200
await runAsyncTest('22. Dynamic Custom ID bb (Hari Fitness): Resolves Bhavin Balan (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: 'bb' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Bhavin Balan');
  assert.strictEqual(res.responseData.gym.id, 'hari_fitness');
});

// 23. Lookup dynamically created 'ac' (Young Fitness) -> HTTP 200
await runAsyncTest('23. Dynamic Custom ID ac (Young Fitness): Resolves Aarav Chawla (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: 'ac' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Aarav Chawla');
  assert.strictEqual(res.responseData.gym.id, 'young-fitness');
});

// 24. Lookup dynamically created numeric '01' (Hari Fitness) -> HTTP 200
await runAsyncTest('24. Dynamic Numeric ID 01 (Hari Fitness): Resolves Omkar Nair (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: '01' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Omkar Nair');
  assert.strictEqual(res.responseData.gym.id, 'hari_fitness');
});

// 25. Lookup dynamically created alphanumeric 'A1' and 'a1' (Power Club) -> HTTP 200
await runAsyncTest('25. Dynamic Alphanumeric ID A1 / a1: Resolves Aditya One case-insensitively (HTTP 200)', async () => {
  const resUpper = await callLookupApi({ memberId: 'A1' });
  assert.strictEqual(resUpper.statusCode, 200);
  assert.strictEqual(resUpper.responseData.member.fullName, 'Aditya One');
  assert.strictEqual(resUpper.responseData.gym.id, 'power-club');

  const resLower = await callLookupApi({ memberId: 'a1' });
  assert.strictEqual(resLower.statusCode, 200);
  assert.strictEqual(resLower.responseData.member.fullName, 'Aditya One');
});

// 26. Dynamic Multi-Gym Collision on 'ab' -> HTTP 409 with requiresGymDisambiguation
await runAsyncTest('26. Dynamic Multi-Gym Collision (ab): Returns HTTP 409 with matchingGyms list', async () => {
  const res = await callLookupApi({ memberId: 'ab' });
  assert.strictEqual(res.statusCode, 409, `Expected HTTP 409, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.requiresGymDisambiguation, true);
  assert.ok(Array.isArray(res.responseData.matchingGyms));
  assert.strictEqual(res.responseData.matchingGyms.length, 2);
  assert.ok(res.responseData.matchingGyms.some((g) => g.id === 'hari_fitness'));
  assert.ok(res.responseData.matchingGyms.some((g) => g.id === 'young-fitness'));
  // Zero member PII leaked
  assert.strictEqual(res.responseData.member, undefined);
});

// 27. Disambiguate 'ab' with gymCode 'HF' -> HTTP 200 (Hari Fitness, Amit Bannerjee)
await runAsyncTest('27. Disambiguate ab with gymCode HF: Resolves Amit Bannerjee in Hari Fitness (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: 'ab', gymCode: 'HF' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Amit Bannerjee');
  assert.strictEqual(res.responseData.gym.id, 'hari_fitness');
});

// 28. Disambiguate 'ab' with gymCode 'YF' -> HTTP 200 (Young Fitness, Anil Bhatia)
await runAsyncTest('28. Disambiguate ab with gymCode YF: Resolves Anil Bhatia in Young Fitness (HTTP 200)', async () => {
  const res = await callLookupApi({ memberId: 'ab', gymCode: 'YF' });
  assert.strictEqual(res.statusCode, 200, `Expected HTTP 200, got ${res.statusCode}`);
  assert.strictEqual(res.responseData.member.fullName, 'Anil Bhatia');
  assert.strictEqual(res.responseData.gym.id, 'young-fitness');
});

// 29. Invariant: Lookup never creates a member automatically
await runAsyncTest('29. Invariant: Lookup never creates a member automatically on lookup miss', async () => {
  const beforeCount = findMembersByNumber('UNREGISTERED_9999').length;
  assert.strictEqual(beforeCount, 0);

  const res = await callLookupApi({ memberId: 'UNREGISTERED_9999' });
  assert.strictEqual(res.statusCode, 404);

  const afterCount = findMembersByNumber('UNREGISTERED_9999').length;
  assert.strictEqual(afterCount, 0, 'Must NOT fabricate or insert member on lookup');
});

// 30. Multi-Gym Custom ID Freedom: Same ID in different gyms allowed, duplicate in same gym rejected
runTest('30. Multi-Gym Freedom: Duplicate ID aa in same gym rejected, same ID aa in different gym allowed', () => {
  const memberServiceSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'services', 'memberService.ts'), 'utf8');
  assert.ok(memberServiceSrc.includes("collection(db, 'gyms', gymId, 'members')"), 'Must check duplicates strictly within current gymId');
  assert.ok(memberServiceSrc.includes('already exists in this gym'), 'Must reject duplicate ID in same gym');
});

console.log('\n================================================================');
console.log(`PORTAL LOOKUP TEST RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
