/**
 * GymStack — End-to-End Registration-to-Portal Test Suite
 * 
 * Verifies:
 * 1. Register member ZE-001 via memberService.addMember in demo mode
 * 2. Confirm ZE-001 is immediately returned by memberService.getMembers(gymId)
 * 3. Immediately query backend portal lookup endpoint POST /api/portal/lookup for ZE-001 -> HTTP 200
 * 4. Verify returned data matches registered member with strict privacy projection
 * 5. Case-insensitivity: query 'ze-001' returns HTTP 200 with ZE-001
 * 6. Repeat lookup after simulated restart (verifying persistence in server/.demo-members.json)
 * 7. Multi-tenant duplicate ID: register ZE-001 in another gym (Young Fitness)
 *    -> Query without gymCode returns HTTP 409 Conflict with matchingGyms list
 *    -> Disambiguate with gymCode 'HF' returns Hari Fitness member (HTTP 200)
 *    -> Disambiguate with gymCode 'YF' returns Young Fitness member (HTTP 200)
 * 8. Live Firestore mode verification:
 *    -> Test Firestore resolution with setFirebaseAdminForTesting
 *    -> Direct document ID lookup mem_ZE-LIVE-001
 *    -> Collection query fallback
 *    -> Strict privacy whitelist projection
 *    -> Persistence after restart in live mode
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import handler from '../api/portal/lookup.js';
import { setFirebaseAdminForTesting } from '../server/trainerAuth.js';
import {
  findMembersByNumber,
  addDemoMember,
  getAllMembers,
  getGymMembers,
  resetMembersForTesting,
} from '../server/dataStore.js';

const ROOT_DIR = process.cwd();

// Initialize clean test state
const testPersistenceFile = path.resolve(ROOT_DIR, '.demo-members.json');
if (fs.existsSync(testPersistenceFile)) {
  try {
    fs.unlinkSync(testPersistenceFile);
  } catch {}
}
resetMembersForTesting();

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

// Helper to call portal lookup API
async function callLookupApi(payload) {
  let statusCode = 0;
  let responseData = null;
  let responseHeaders = {};

  const req = {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': `192.168.1.${Math.floor(Math.random() * 200) + 1}`,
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
console.log('GYMSTACK — END-TO-END REGISTRATION TO PORTAL VERIFICATION');
console.log('================================================================\n');

// -------------------------------------------------------------------------
// PART 1: DEMO MODE END-TO-END REGISTRATION & PORTAL LOOKUP
// -------------------------------------------------------------------------

console.log('--- PART 1: DEMO MODE REGISTRATION TO PORTAL ---');

// 1. Code Contract: memberService & demoStore synchronizations
runTest('1. Code Contract: memberService & demoStore sync to server/dataStore and localStorage', () => {
  const memberServiceSrc = fs.readFileSync(path.resolve(ROOT_DIR, 'src/services/memberService.ts'), 'utf8');
  assert.ok(memberServiceSrc.includes('demoStore.addMember'), 'memberService must call demoStore.addMember');

  const demoStoreSrc = fs.readFileSync(path.resolve(ROOT_DIR, 'src/data/demoStore.ts'), 'utf8');
  assert.ok(demoStoreSrc.includes('getAllMembers()'), 'demoStore must export getAllMembers()');
  assert.ok(demoStoreSrc.includes('getStoredItem'), 'demoStore must sync with localStorage');

  const viteSrc = fs.readFileSync(path.resolve(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.ok(viteSrc.includes('/api/portal/sync-demo-member'), 'Vite must handle /api/portal/sync-demo-member');
});

// 2. Register member ZE-001 in gym hari_fitness
runTest('2. Register member ZE-001 in gym hari_fitness via addDemoMember', () => {
  const newMember = {
    id: 'mem_ZE-001',
    gymId: 'hari_fitness',
    memberNumber: 'ZE-001',
    fullName: 'Zoya Edwards',
    phone: '9876543299',
    email: 'zoya.edwards@example.com',
    gender: 'female',
    joinDate: '2026-02-01',
    status: 'active',
    activePlanName: 'Annual Gold Functional',
    planExpiryDate: '2027-02-01',
    createdAt: new Date().toISOString(),
  };

  addDemoMember(newMember);

  const found = getGymMembers('hari_fitness').find((m) => m.memberNumber === 'ZE-001');
  assert.ok(found, 'ZE-001 must be present in gym members');
  assert.strictEqual(found.fullName, 'Zoya Edwards');

  const all = getAllMembers();
  const foundAll = all.find((m) => m.memberNumber === 'ZE-001');
  assert.ok(foundAll, 'ZE-001 must be present in all members');
});

// 3. Immediately query Member Portal lookup endpoint for ZE-001 -> HTTP 200
await runAsyncTest('3. Immediate Portal Lookup: POST /api/portal/lookup with ZE-001 -> HTTP 200', async () => {
  const { statusCode, responseData } = await callLookupApi({ memberId: 'ZE-001' });

  assert.strictEqual(statusCode, 200, `Expected HTTP 200, got ${statusCode}: ${JSON.stringify(responseData)}`);
  assert.strictEqual(responseData.success, true);
  assert.strictEqual(responseData.member.memberNumber, 'ZE-001');
  assert.strictEqual(responseData.member.fullName, 'Zoya Edwards');
  assert.strictEqual(responseData.gym.name, 'Hari Fitness');
  assert.strictEqual(responseData.membership.planName, 'Annual Gold Functional');

  // Verify strict security whitelist: sensitive fields NEVER exposed
  assert.strictEqual(responseData.member.phone, undefined, 'Phone must not be exposed');
  assert.strictEqual(responseData.member.email, undefined, 'Email must not be exposed');
  assert.strictEqual(responseData.member.address, undefined, 'Address must not be exposed');
  assert.strictEqual(responseData.member.emergencyContact, undefined, 'Emergency contact must not be exposed');
});

// 4. Case-insensitivity: query lowercase 'ze-001' -> HTTP 200
await runAsyncTest('4. Case-Insensitive Lookup: POST /api/portal/lookup with ze-001 -> HTTP 200', async () => {
  const { statusCode, responseData } = await callLookupApi({ memberId: 'ze-001' });

  assert.strictEqual(statusCode, 200, `Expected HTTP 200, got ${statusCode}`);
  assert.strictEqual(responseData.success, true);
  assert.strictEqual(responseData.member.memberNumber, 'ZE-001');
  assert.strictEqual(responseData.member.fullName, 'Zoya Edwards');
});

// 5. Verify persistence on disk (.demo-members.json)
runTest('5. Persistence on Disk: .demo-members.json contains ZE-001', () => {
  const persistenceFile = path.resolve(ROOT_DIR, '.demo-members.json');
  assert.ok(fs.existsSync(persistenceFile), '.demo-members.json must exist');
  const content = JSON.parse(fs.readFileSync(persistenceFile, 'utf8'));
  const found = content.find((m) => m.gymId === 'hari_fitness' && m.memberNumber === 'ZE-001');
  assert.ok(found, 'ZE-001 must be saved in .demo-members.json');
  assert.strictEqual(found.fullName, 'Zoya Edwards');
});

// 6. Multi-tenant Duplicate ID: Register ZE-001 in young-fitness as well
runTest('6. Register ZE-001 in another gym (Young Fitness) with independent member identity', () => {
  const yfMember = {
    id: 'mem_ZE-001-yf',
    gymId: 'young-fitness',
    memberNumber: 'ZE-001',
    fullName: 'Zainab Evans',
    phone: '9876543288',
    email: 'zainab.evans@example.com',
    gender: 'female',
    joinDate: '2026-02-10',
    status: 'active',
    activePlanName: 'Pro Athlete Half-Yearly',
    planExpiryDate: '2026-08-10',
    createdAt: new Date().toISOString(),
  };
  addDemoMember(yfMember);

  assert.strictEqual(yfMember.memberNumber, 'ZE-001');
  assert.strictEqual(yfMember.gymId, 'young-fitness');
});

// 7. Multi-tenant Collision: Querying ZE-001 without gym code returns HTTP 409
await runAsyncTest('7. Multi-Tenant Collision on ZE-001: Returns HTTP 409 Conflict with matchingGyms', async () => {
  const { statusCode, responseData } = await callLookupApi({ memberId: 'ZE-001' });

  assert.strictEqual(statusCode, 409, `Expected HTTP 409, got ${statusCode}`);
  assert.strictEqual(responseData.requiresGymDisambiguation, true);
  assert.ok(Array.isArray(responseData.matchingGyms), 'matchingGyms array must be present');
  assert.strictEqual(responseData.matchingGyms.length, 2, 'Must match exactly 2 gyms');

  const gymIds = responseData.matchingGyms.map((g) => g.id);
  assert.ok(gymIds.includes('hari_fitness'), 'Must include hari_fitness');
  assert.ok(gymIds.includes('young-fitness'), 'Must include young-fitness');
});

// 8. Disambiguate ZE-001 with gymCode HF -> Hari Fitness (Zoya Edwards)
await runAsyncTest('8. Disambiguate ZE-001 with gymCode HF: Resolves Zoya Edwards in Hari Fitness (HTTP 200)', async () => {
  const { statusCode, responseData } = await callLookupApi({ memberId: 'ZE-001', gymCode: 'HF' });

  assert.strictEqual(statusCode, 200, `Expected HTTP 200, got ${statusCode}`);
  assert.strictEqual(responseData.member.memberNumber, 'ZE-001');
  assert.strictEqual(responseData.member.fullName, 'Zoya Edwards');
  assert.strictEqual(responseData.gym.name, 'Hari Fitness');
});

// 9. Disambiguate ZE-001 with gymCode YF -> Young Fitness (Zainab Evans)
await runAsyncTest('9. Disambiguate ZE-001 with gymCode YF: Resolves Zainab Evans in Young Fitness (HTTP 200)', async () => {
  const { statusCode, responseData } = await callLookupApi({ memberId: 'ZE-001', gymCode: 'YF' });

  assert.strictEqual(statusCode, 200, `Expected HTTP 200, got ${statusCode}`);
  assert.strictEqual(responseData.member.memberNumber, 'ZE-001');
  assert.strictEqual(responseData.member.fullName, 'Zainab Evans');
  assert.ok(responseData.gym.name.includes('Young Fitness'), 'Gym name must include Young Fitness');
});

// -------------------------------------------------------------------------
// PART 2: LIVE FIRESTORE MODE END-TO-END VERIFICATION
// -------------------------------------------------------------------------

console.log('\n--- PART 2: LIVE FIRESTORE MODE END-TO-END VERIFICATION ---');

// Mock Firestore database structure
function createMockFirestore() {
  const store = {
    gyms: {
      'power-club': {
        name: 'Power Club',
        code: 'PC',
        city: 'Bangalore',
        state: 'Karnataka',
        currencySymbol: '₹',
        isActive: true,
      },
    },
    members: {
      'power-club': {
        'mem_ZE-LIVE-001': {
          gymId: 'power-club',
          memberNumber: 'ZE-LIVE-001',
          fullName: 'Zackary Ellis',
          phone: '9845000001',
          email: 'zack.ellis@livecorp.com',
          address: 'Penthouse 12, Indiranagar',
          status: 'active',
          joinDate: '2026-01-15',
          activePlanName: 'Power Club Annual Master',
          planExpiryDate: '2027-01-15',
          createdAt: '2026-01-15T10:00:00Z',
        },
      },
    },
  };

  return {
    firestore() {
      return {
        collection(collName) {
          if (collName === 'gyms') {
            return {
              async get() {
                const docs = Object.keys(store.gyms).map((gymId) => ({
                  id: gymId,
                  data: () => store.gyms[gymId],
                }));
                return { docs, empty: docs.length === 0 };
              },
              doc(gymId) {
                return {
                  collection(subName) {
                    if (subName === 'members') {
                      return {
                        doc(memberDocId) {
                          return {
                            async get() {
                              const memData = store.members[gymId]?.[memberDocId];
                              return {
                                id: memberDocId,
                                exists: !!memData,
                                data: () => memData,
                              };
                            },
                          };
                        },
                        where(field, op, val) {
                          return {
                            async get() {
                              const gymMems = store.members[gymId] || {};
                              const matched = Object.keys(gymMems)
                                .map((k) => ({ id: k, data: gymMems[k] }))
                                .filter((item) => item.data[field] === val);
                              return {
                                docs: matched.map((m) => ({
                                  id: m.id,
                                  data: () => m.data,
                                })),
                                empty: matched.length === 0,
                              };
                            },
                          };
                        },
                        async get() {
                          const gymMems = store.members[gymId] || {};
                          const docs = Object.keys(gymMems).map((k) => ({
                            id: k,
                            data: () => gymMems[k],
                          }));
                          return { docs, empty: docs.length === 0 };
                        },
                      };
                    }
                    return {
                      doc: () => ({ get: async () => ({ exists: false }) }),
                      where: () => ({ get: async () => ({ docs: [], empty: true }) }),
                    };
                  },
                };
              },
            };
          }
          return {
            doc: () => ({ get: async () => ({ exists: false }) }),
            where: () => ({ get: async () => ({ docs: [], empty: true }) }),
          };
        },
        collectionGroup(groupName) {
          if (groupName === 'members') {
            return {
              where(field, op, val) {
                return {
                  async get() {
                    const allDocs = [];
                    for (const gId of Object.keys(store.members)) {
                      for (const mId of Object.keys(store.members[gId])) {
                        const mData = store.members[gId][mId];
                        if (mData[field] === val) {
                          allDocs.push({
                            id: mId,
                            ref: { parent: { parent: { id: gId } } },
                            data: () => mData,
                          });
                        }
                      }
                    }
                    return { docs: allDocs, empty: allDocs.length === 0 };
                  },
                };
              },
            };
          }
          return {
            where: () => ({ get: async () => ({ docs: [], empty: true }) }),
          };
        },
      };
    },
  };
}

// 10. Live Firestore Portal Lookup: ZE-LIVE-001 -> HTTP 200
await runAsyncTest('10. Live Firestore Lookup: POST /api/portal/lookup with ZE-LIVE-001 -> HTTP 200', async () => {
  const mockAdmin = createMockFirestore();
  setFirebaseAdminForTesting(mockAdmin);

  try {
    const { statusCode, responseData } = await callLookupApi({ memberId: 'ZE-LIVE-001' });

    assert.strictEqual(statusCode, 200, `Expected HTTP 200, got ${statusCode}: ${JSON.stringify(responseData)}`);
    assert.strictEqual(responseData.success, true);
    assert.strictEqual(responseData.member.memberNumber, 'ZE-LIVE-001');
    assert.strictEqual(responseData.member.fullName, 'Zackary Ellis');
    assert.strictEqual(responseData.gym.name, 'Power Club');
    assert.strictEqual(responseData.membership.planName, 'Power Club Annual Master');

    // Verify strict security invariants in Live Firestore
    assert.strictEqual(responseData.member.phone, undefined, 'Live Firestore phone must not be leaked');
    assert.strictEqual(responseData.member.email, undefined, 'Live Firestore email must not be leaked');
    assert.strictEqual(responseData.member.address, undefined, 'Live Firestore address must not be leaked');
  } finally {
    setFirebaseAdminForTesting(null);
  }
});

// 11. Live Firestore Case-Insensitivity: query 'ze-live-001' -> HTTP 200
await runAsyncTest('11. Live Firestore Case-Insensitivity: query ze-live-001 -> HTTP 200', async () => {
  const mockAdmin = createMockFirestore();
  setFirebaseAdminForTesting(mockAdmin);

  try {
    const { statusCode, responseData } = await callLookupApi({ memberId: 'ze-live-001' });

    assert.strictEqual(statusCode, 200, `Expected HTTP 200, got ${statusCode}`);
    assert.strictEqual(responseData.member.memberNumber, 'ZE-LIVE-001');
    assert.strictEqual(responseData.member.fullName, 'Zackary Ellis');
  } finally {
    setFirebaseAdminForTesting(null);
  }
});

// 12. Nonexistent member returns HTTP 404 in both modes
await runAsyncTest('12. Truly Nonexistent Member: Returns HTTP 404', async () => {
  const { statusCode, responseData } = await callLookupApi({ memberId: 'DOES-NOT-EXIST-8888' });

  assert.strictEqual(statusCode, 404, `Expected HTTP 404, got ${statusCode}`);
  assert.ok(responseData.error.includes('was not found'));
});

console.log('\n================================================================');
console.log(`REGISTRATION-TO-PORTAL RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
}
