import { UserProfile } from '../types/gym';

export const DEMO_SESSION_KEY = 'sr_gym_demo_session_active';
export const DEMO_TENANT_STORAGE_KEY = 'sr_gym_current_demo_gym';

/**
 * Checks whether the current browser session is running in isolated interactive demo mode.
 */
export const isDemoSessionActive = (): boolean => {
  try {
    return (
      localStorage.getItem(DEMO_SESSION_KEY) === 'true' ||
      localStorage.getItem('sr_gym_demo_signed_in') === 'true'
    );
  } catch {
    return false;
  }
};

/**
 * Activates or deactivates interactive demo mode in local storage.
 */
export const setDemoSessionActive = (active: boolean): void => {
  try {
    if (active) {
      localStorage.setItem(DEMO_SESSION_KEY, 'true');
      localStorage.setItem('sr_gym_demo_signed_in', 'true');
    } else {
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.removeItem('sr_gym_demo_signed_in');
      localStorage.removeItem(DEMO_TENANT_STORAGE_KEY);
    }
  } catch (e) {
    console.warn('LocalStorage is not accessible:', e);
  }
};

/**
 * Default guest operator profile for prospective customers exploring the interactive demo.
 * Strictly decoupled from any real gym credentials or production Firebase UID.
 */
export const DEMO_GUEST_PROFILE: UserProfile = {
  id: 'demo-guest-operator',
  email: 'demo@sr-codelabs.com',
  displayName: 'Demo Guest Operator',
  role: 'owner',
  gymId: 'young-fitness',
  gymName: 'Young Fitness (Sample)',
  phone: '+91 98765 00000',
  isActive: true,
  status: 'active',
  createdAt: '2026-01-01T00:00:00Z',
};
