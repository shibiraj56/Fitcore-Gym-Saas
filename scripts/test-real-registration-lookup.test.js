/**
 * GymStack SaaS — Real Local End-to-End Registration to Portal Regression Test
 * 
 * Tests the REAL end-to-end integration:
 * 1. Spins up the Vite dev server with real HTTP middleware and routes.
 * 2. Creates a member through the real memberService.addMember registration flow.
 * 3. Immediately queries the portal lookup API via real HTTP POST /api/portal/lookup.
 * 4. Confirms HTTP 200 with strict privacy whitelist projection.
 * 5. Tests custom ID formats (alphanumeric, hyphens, underscores, slashes).
 * 6. Verifies tenant isolation and duplicate ID collision disambiguation (HTTP 409).
 * 7. Disambiguates duplicate member ID by gym code (HTTP 200).
 * 8. Verifies non-existent member returns HTTP 404.
 */

import assert from 'assert';
import { createServer } from 'vite';
import createJiti from 'jiti';

const jiti = createJiti(process.cwd());
const { memberService } = jiti('./src/services/memberService.ts');
const { demoStore } = jiti('./src/data/demoStore.ts');

const TEST_PORT = 3012;

let passed = 0;
let failed = 0;

function pass(msg) {
  console.log(`✔ [PASS] ${msg}`);
  passed++;
}

function fail(msg, err) {
  console.error(`✘ [FAIL] ${msg}:`, err?.message || err);
  failed++;
}

async function runRealLocalE2ETest() {
  console.log('================================================================');
  console.log('GYMSTACK — REAL LOCAL REGISTRATION TO PORTAL E2E VERIFICATION');
  console.log('================================================================\n');

  let viteServer = null;

  try {
    // Step 1: Start real Vite Dev Server
    console.log(`[Step 1] Initializing Vite dev server on port ${TEST_PORT}...`);
    viteServer = await createServer({
      configFile: './vite.config.ts',
      optimizeDeps: { noDiscovery: true },
      server: { port: TEST_PORT },
    });
    await viteServer.listen();
    const actualPort = viteServer.httpServer.address().port;
    pass(`Vite server actively listening at http://localhost:${actualPort}`);

    const baseUrl = `http://localhost:${actualPort}`;

    // Step 2: Register a new member using memberService.addMember
    const timestamp = Date.now().toString().slice(-4);
    const customMemberId = `ZE-E2E-${timestamp}`;
    const gym1Id = 'hari_fitness';

    console.log(`\n[Step 2] Registering member "${customMemberId}" in "${gym1Id}" via memberService.addMember...`);
    const registered = await memberService.addMember(gym1Id, {
      memberNumber: customMemberId,
      fullName: 'Zara Ellison',
      phone: '9876543210',
      email: 'zara.ellison@example.com',
      gender: 'female',
      joinDate: '2026-02-01',
      status: 'active',
      activePlanName: 'Elite Functional Year',
      planExpiryDate: '2027-02-01',
    });

    assert.ok(registered, 'memberService.addMember must return created member');
    assert.strictEqual(registered.memberNumber, customMemberId, 'Stored memberNumber must match input');
    pass(`Member "${customMemberId}" successfully saved via memberService.addMember`);

    // Step 3: Verify memberService.getMembers returns the new member
    const membersList = await memberService.getMembers(gym1Id);
    const foundInList = membersList.some((m) => m.memberNumber === customMemberId);
    assert.ok(foundInList, 'Newly created member must be in memberService.getMembers list');
    pass(`Member "${customMemberId}" immediately discoverable in memberService.getMembers`);

    // Step 4: Immediately query portal lookup API via real HTTP
    console.log(`\n[Step 3] Querying real HTTP POST /api/portal/lookup for "${customMemberId}"...`);
    const res1 = await fetch(`${baseUrl}/api/portal/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: customMemberId }),
    });

    const status1 = res1.status;
    const body1 = await res1.json();
    assert.strictEqual(status1, 200, `Expected HTTP 200, got ${status1}: ${JSON.stringify(body1)}`);
    assert.strictEqual(body1.success, true, 'Response must have success: true');
    assert.strictEqual(body1.member.memberNumber, customMemberId, 'Returned memberNumber must match');
    assert.strictEqual(body1.member.fullName, 'Zara Ellison', 'Returned fullName must match');
    assert.strictEqual(body1.gym.id, gym1Id, 'Returned gymId must match');

    // Strict Data Whitelist Projection Invariant: zero PII exposure
    assert.strictEqual(body1.member.phone, undefined, 'Whitelisted projection must NOT expose phone');
    assert.strictEqual(body1.member.email, undefined, 'Whitelisted projection must NOT expose email');
    assert.strictEqual(body1.member.address, undefined, 'Whitelisted projection must NOT expose address');
    assert.strictEqual(body1.member.dob, undefined, 'Whitelisted projection must NOT expose DOB');
    assert.strictEqual(body1.member.notes, undefined, 'Whitelisted projection must NOT expose notes');
    pass(`Real HTTP POST /api/portal/lookup returned HTTP 200 with strict privacy projection`);

    // Step 5: Test Case-Insensitive Lookup (e.g. lowercase)
    const resCase = await fetch(`${baseUrl}/api/portal/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: customMemberId.toLowerCase() }),
    });
    const statusCase = resCase.status;
    const bodyCase = await resCase.json();
    assert.strictEqual(statusCase, 200, `Case-insensitive lookup expected HTTP 200, got ${statusCase}`);
    assert.strictEqual(bodyCase.member.memberNumber, customMemberId);
    pass(`Case-insensitive lookup for "${customMemberId.toLowerCase()}" returned HTTP 200`);

    // Step 6: Test Multi-Tenant Isolation & Duplicate ID Handling
    // Register the identical Member ID in a second independent gym: "young-fitness"
    const gym2Id = 'young-fitness';
    console.log(`\n[Step 4] Registering duplicate Member ID "${customMemberId}" in "${gym2Id}"...`);
    const registeredGym2 = await memberService.addMember(gym2Id, {
      memberNumber: customMemberId,
      fullName: 'Zack Evans',
      phone: '9812345678',
      email: 'zack.evans@youngfitness.com',
      gender: 'male',
      joinDate: '2026-02-15',
      status: 'active',
      activePlanName: 'Pro Athlete Quarterly',
      planExpiryDate: '2026-08-15',
    });
    assert.ok(registeredGym2, 'Member in gym 2 must be created');
    pass(`Member "${customMemberId}" independently registered in "${gym2Id}"`);

    // Lookup WITHOUT gymCode must return HTTP 409 Collision Disambiguation
    console.log(`\n[Step 5] Calling POST /api/portal/lookup without gymCode to verify collision detection...`);
    const resCollision = await fetch(`${baseUrl}/api/portal/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: customMemberId }),
    });
    const statusCollision = resCollision.status;
    const bodyCollision = await resCollision.json();
    assert.strictEqual(statusCollision, 409, `Expected HTTP 409 Conflict for duplicate ID, got ${statusCollision}`);
    assert.strictEqual(bodyCollision.requiresGymDisambiguation, true, 'Must require disambiguation');
    assert.ok(Array.isArray(bodyCollision.matchingGyms), 'Must provide matchingGyms list');
    assert.strictEqual(bodyCollision.matchingGyms.length, 2, 'Must list exactly 2 gyms');
    pass(`Duplicate Member ID collision properly rejected with HTTP 409 and matchingGyms list`);

    // Disambiguate with gymCode 'HF' -> returns Gym 1 (Hari Fitness)
    console.log(`\n[Step 6] Disambiguating with gymCode 'HF'...`);
    const resDisambig1 = await fetch(`${baseUrl}/api/portal/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: customMemberId, gymCode: 'HF' }),
    });
    const bodyDisambig1 = await resDisambig1.json();
    assert.strictEqual(resDisambig1.status, 200, 'Disambiguation with HF must return 200');
    assert.strictEqual(bodyDisambig1.member.fullName, 'Zara Ellison', 'Must resolve Hari Fitness member');
    assert.strictEqual(bodyDisambig1.gym.id, gym1Id);
    pass(`Disambiguation with gymCode 'HF' correctly returned Zara Ellison at Hari Fitness`);

    // Disambiguate with gymCode 'YF' -> returns Gym 2 (Young Fitness)
    console.log(`\n[Step 7] Disambiguating with gymCode 'YF'...`);
    const resDisambig2 = await fetch(`${baseUrl}/api/portal/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: customMemberId, gymCode: 'YF' }),
    });
    const bodyDisambig2 = await resDisambig2.json();
    assert.strictEqual(resDisambig2.status, 200, 'Disambiguation with YF must return 200');
    assert.strictEqual(bodyDisambig2.member.fullName, 'Zack Evans', 'Must resolve Young Fitness member');
    assert.strictEqual(bodyDisambig2.gym.id, gym2Id);
    pass(`Disambiguation with gymCode 'YF' correctly returned Zack Evans at Young Fitness`);

    // Step 7: Test arbitrary custom formats: e.g. "MEM/2026/E2E", "aa-reg", "01"
    const customFormats = ['MEM/2026/E2E', 'aa-reg', '01-reg', 'HF_CUSTOM_99'];
    for (const fmt of customFormats) {
      await memberService.addMember('power-club', {
        memberNumber: fmt,
        fullName: `Custom User ${fmt}`,
        joinDate: '2026-01-01',
        status: 'active',
      });
      const resFmt = await fetch(`${baseUrl}/api/portal/lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: fmt }),
      });
      assert.strictEqual(resFmt.status, 200, `Custom format ${fmt} must resolve to 200`);
      const bodyFmt = await resFmt.json();
      assert.strictEqual(bodyFmt.member.memberNumber, fmt);
      pass(`Custom ID format "${fmt}" successfully created and resolved via portal API`);
    }

    // Step 8: Non-existent Member returns HTTP 404
    const res404 = await fetch(`${baseUrl}/api/portal/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: 'DEFINITELY_NONEXISTENT_99999' }),
    });
    assert.strictEqual(res404.status, 404, 'Non-existent member must return 404');
    pass(`Non-existent Member ID returned HTTP 404 Not Found`);

  } catch (err) {
    fail('Real local E2E test execution failed', err);
  } finally {
    if (viteServer) {
      console.log('\nStopping Vite test dev server...');
      await viteServer.close();
      console.log('Vite test dev server stopped.');
    }
  }

  console.log('\n================================================================');
  console.log(`REAL LOCAL E2E RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runRealLocalE2ETest();
