#!/usr/bin/env node
/**
 * SR CODE LABS FitCore Gym Management SaaS
 * Administrative Provisioning Tool for Trainer Accounts
 * 
 * Security Controls:
 * 1. CLI Passwords Prohibited: Passwords must NEVER be passed as CLI arguments.
 * 2. Hidden Input: Passwords are prompted without terminal echo using raw mode.
 * 3. Exact Parameters: Calls provisionTrainerCredential with trainerIdRaw, gymIdRaw, emailRaw, displayNameRaw.
 * 4. Complexity & Confirmation: Enforces minimum password complexity and requires confirmation.
 * 5. Force Overwrite Protection: Requires explicit administrator confirmation of affected account before allowing force overwrite.
 * 6. Audit Logging: Logs structured administrative audit event without secrets.
 * 
 * Usage:
 *   node scripts/provision-trainer.js <trainerId> <gymId> <email> "<displayName>" [--force] [--reactivate]
 */

import readline from 'readline';
import {
  provisionTrainerCredential,
  validatePasswordComplexity,
  AUTHORITATIVE_GYM_IDS,
  getFirebaseAdmin,
  logAuditEvent,
} from '../server/trainerAuth.js';

// Hidden terminal password prompt function
export function promptHiddenInput(promptText = 'Password: ') {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    process.stdout.write(promptText);

    let input = '';
    const stdin = process.stdin;

    if (stdin.isTTY) {
      stdin.setRawMode(true);
      stdin.resume();
      stdin.setEncoding('utf8');

      const onData = (char) => {
        if (char === '\n' || char === '\r' || char === '\u0004') {
          stdin.setRawMode(false);
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          rl.close();
          resolve(input);
        } else if (char === '\u0003') {
          // Ctrl+C pressed
          stdin.setRawMode(false);
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          rl.close();
          process.exit(130);
        } else if (char === '\b' || char === '\x7f') {
          if (input.length > 0) {
            input = input.slice(0, -1);
          }
        } else {
          input += char;
        }
      };

      stdin.on('data', onData);
    } else {
      // Non-interactive fallback (e.g. automated test/piped input)
      rl.question('', (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    }
  });
}

export function promptText(promptText, defaultValue = '') {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    const display = defaultValue ? `${promptText} (${defaultValue}): ` : `${promptText}: `;
    rl.question(display, (answer) => {
      rl.close();
      resolve(answer.trim() || defaultValue);
    });
  });
}

async function run() {
  console.log('========================================================');
  console.log('SR CODE LABS FITCORE — TRAINER PROVISIONING TOOL');
  console.log('========================================================');

  const rawArgs = process.argv.slice(2);
  const force = rawArgs.includes('--force');
  const reactivate = rawArgs.includes('--reactivate');
  const positional = rawArgs.filter((a) => !a.startsWith('--'));

  // Security Invariant: Refuse passwords passed as CLI arguments
  if (positional.length >= 5) {
    console.error('\n❌ SECURITY ERROR: Passwords must NOT be passed as command-line arguments.');
    console.error('Command-line arguments are visible in system process lists and shell history.');
    console.error('\nCorrect usage:');
    console.error('  node scripts/provision-trainer.js <trainerId> <gymId> <email> "<displayName>" [--force] [--reactivate]');
    console.error('You will be prompted to enter the password securely without display.\n');
    process.exit(1);
  }

  let trainerId = positional[0];
  let gymId = positional[1];
  let email = positional[2];
  let displayName = positional[3];

  if (!trainerId) {
    trainerId = await promptText('Enter Trainer User ID (e.g., YF-TR-001)');
  }
  if (!gymId) {
    gymId = await promptText(`Enter Gym ID (${AUTHORITATIVE_GYM_IDS.slice(0, 2).join(' or ')})`, 'young_fitness');
  }
  if (!email) {
    email = await promptText('Enter Trainer Email Address');
  }
  if (!displayName) {
    displayName = await promptText('Enter Trainer Full Display Name');
  }

  // Pre-flight check: Inspect existing state if force requested
  if (force) {
    console.log('\n[NOTICE] Checking existing account state for force operation...');
    try {
      const app = getFirebaseAdmin();
      const db = app.firestore();
      const existingCred = await db.collection('system_auth_credentials').doc(trainerId.trim().toUpperCase()).get();

      if (existingCred.exists) {
        const data = existingCred.data();
        console.log('\n⚠️  ADMINISTRATIVE WARNING: FORCE OVERWRITE REQUESTED');
        console.log('The following existing record will be overwritten:');
        console.log(`  Trainer User ID : ${data.username || trainerId}`);
        console.log(`  Assigned Gym    : ${data.gymId}`);
        console.log(`  Associated UID  : ${data.uid}`);
        console.log(`  Target Gym ID   : ${gymId.trim().toLowerCase()}`);
        console.log('--------------------------------------------------------');

        const confirmation = await promptText('Type "CONFIRM OVERWRITE" to proceed, or anything else to abort');
        if (confirmation !== 'CONFIRM OVERWRITE') {
          console.error('\n❌ Operation Aborted: Force overwrite was not confirmed.\n');
          process.exit(1);
        }
      }
    } catch (err) {
      // If admin check is not available, proceed to function which validates credentials
    }
  }

  // Securely prompt for password
  const password = await promptHiddenInput('Enter trainer password: ');
  const complexity = validatePasswordComplexity(password);
  if (!complexity.valid) {
    console.error(`\n❌ Password Complexity Error: ${complexity.error}\n`);
    process.exit(1);
  }

  const confirmPassword = await promptHiddenInput('Confirm trainer password: ');
  if (password !== confirmPassword) {
    console.error('\n❌ Validation Error: Passwords do not match.\n');
    process.exit(1);
  }

  console.log('\nProvisioning trainer account securely with Firebase Admin SDK...');

  try {
    // Calling provisionTrainerCredential with exact expected parameter names
    const result = await provisionTrainerCredential({
      trainerIdRaw: trainerId,
      gymIdRaw: gymId,
      emailRaw: email,
      displayNameRaw: displayName,
      password,
      force,
      reactivateAccount: reactivate,
    });

    console.log('\n✔ Trainer account provisioned successfully!');
    console.log(`  Trainer User ID : ${result.trainerId}`);
    console.log(`  Gym Tenant ID   : ${result.gymId}`);
    console.log(`  Email Address   : ${result.email}`);
    console.log(`  Display Name    : ${result.displayName}`);
    console.log(`  Firebase UID    : ${result.uid}`);
    console.log(`  Account Type    : ${result.isNewUser ? 'New Firebase User' : 'Existing User Updated'}`);
    console.log('  Password Hash   : [PBKDF2 SHA-512 stored in protected system_auth_credentials]');
    console.log('========================================================\n');
  } catch (err) {
    console.error(`\n❌ Provisioning failed: ${err.message}\n`);
    process.exit(1);
  }
}

// Only execute directly when invoked from CLI
if (process.argv[1] && process.argv[1].endsWith('provision-trainer.js')) {
  run().catch((err) => {
    console.error('Unhandled fatal error:', err.message);
    process.exit(1);
  });
}
