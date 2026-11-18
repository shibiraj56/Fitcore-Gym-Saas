/**
 * SR CODE LABS FitCore Gym Management SaaS
 * TypeScript Declaration File for Server-Side Trainer Authentication Module
 */

export const AUTHORITATIVE_GYM_IDS: readonly string[];

export function setFirebaseAdminForTesting(instance: any): void;

export function parseServiceAccountCredential(input: any): any;

export function ensureLocalEnvLoaded(): void;

export function isFirebaseAdminConfigured(): boolean;

export function getFirebaseAdmin(): any;

export interface PasswordComplexityResult {
  valid: boolean;
  error?: string;
}

export function validatePasswordComplexity(password: string): PasswordComplexityResult;

export interface HashResult {
  hash: string;
  salt: string;
}

export function hashPassword(password: string, salt?: string | null): HashResult;

export function verifyPassword(password: string, storedHash: string, salt: string): boolean;

export function getVerifiedClientIp(req: any): string;

export interface RateLimitStatus {
  isRateLimited: boolean;
  remainingAttempts: number;
  retryAfterSeconds?: number;
}

export function checkRateLimit(
  key: string,
  maxAttempts?: number,
  windowMs?: number
): Promise<RateLimitStatus>;

export function recordFailedAttempt(key: string, windowMs?: number): Promise<void>;

export function clearRateLimit(key: string): Promise<void>;

export interface TrainerUserSafeProfile {
  uid: string;
  username: string;
  displayName: string;
  gymId: string;
  role: string;
}

export interface TrainerAuthResult {
  success: boolean;
  customToken: string;
  user: TrainerUserSafeProfile;
}

export function authenticateTrainer(
  usernameRaw: string,
  password: string
): Promise<TrainerAuthResult>;

export interface AuditEventInput {
  action: string;
  trainerId?: string;
  gymId?: string;
  uid?: string;
  operator?: string;
  details?: string | null;
  [key: string]: any;
}

export interface AuditEventOutput {
  timestamp: string;
  action: string;
  trainerId?: string;
  gymId?: string;
  uid?: string;
  operator: string;
  details: string | null;
}

export function logAuditEvent(event: AuditEventInput): AuditEventOutput;

export interface ProvisionTrainerParams {
  trainerIdRaw: string;
  gymIdRaw: string;
  emailRaw: string;
  displayNameRaw: string;
  password: string;
  force?: boolean;
  reactivateAccount?: boolean;
  confirmedExistingState?: any;
}

export interface ProvisionTrainerResult {
  success: boolean;
  trainerId: string;
  gymId: string;
  email: string;
  displayName: string;
  uid: string;
  isNewUser: boolean;
}

export function provisionTrainerCredential(
  params: ProvisionTrainerParams
): Promise<ProvisionTrainerResult>;
