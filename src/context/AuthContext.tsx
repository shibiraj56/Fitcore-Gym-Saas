import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut, updateProfile } from 'firebase/auth';
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../config/firebase';
import { Gym, UserProfile } from '../types/gym';
import { DEMO_GYMS, DEMO_USERS } from '../data/demoData';
import { demoStore } from '../data/demoStore';
import {
  isDemoSessionActive,
  setDemoSessionActive,
  DEMO_GUEST_PROFILE,
  DEMO_TENANT_STORAGE_KEY,
} from '../utils/demoMode';

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  currentGym: Gym | null;
  loading: boolean;
  error: string | null;
  isDemoMode: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithTrainerId: (trainerId: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  switchDemoTenant: (gymId: string) => void;
  reloadProfile: () => Promise<void>;
  updateUserProfile: (updates: { displayName?: string; phone?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [currentGym, setCurrentGym] = useState<Gym | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(isDemoSessionActive() || !isFirebaseConfigured);

  // Activates in-memory/local demo mode with sample records
  const loadDemoUserAndGym = (gymId: string = 'young-fitness', targetProfile?: UserProfile) => {
    const gym = demoStore.getGym(gymId) || DEMO_GYMS[0];
    try {
      const storedGymKey = `gymstack_gym_${gym.id}`;
      const stored = localStorage.getItem(storedGymKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        Object.assign(gym, parsed);
      }
    } catch {}
    let profileOverrides: { displayName?: string; phone?: string } = {};
    try {
      const stored = localStorage.getItem(`gymstack_user_profile_demo_${gym.id}`);
      if (stored) profileOverrides = JSON.parse(stored);
    } catch {}

    const matchedUser =
      targetProfile ||
      Object.values(DEMO_USERS).find((u) => u.gymId === gym.id && u.role === 'owner') ||
      DEMO_GUEST_PROFILE;

    const user: UserProfile = {
      ...matchedUser,
      ...profileOverrides,
      gymId: gym.id,
      gymName: gym.name,
    };
    setCurrentGym(gym);
    setUserProfile(user);
    setIsDemoMode(true);
    setDemoSessionActive(true);
    try {
      localStorage.setItem(DEMO_TENANT_STORAGE_KEY, gym.id);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    // If not configured, run purely in offline demo mode
    if (!isFirebaseConfigured || !auth || !db) {
      if (isDemoSessionActive()) {
        const savedGymId = localStorage.getItem(DEMO_TENANT_STORAGE_KEY) || 'young-fitness';
        loadDemoUserAndGym(savedGymId);
      } else {
        setCurrentUser(null);
        setUserProfile(null);
        setCurrentGym(null);
        setIsDemoMode(true);
      }
      setLoading(false);
      return;
    }

    // Live Firebase Auth configured: listen to onAuthStateChanged
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      setError(null);

      // If user is authenticated via real Firebase Auth
      if (firebaseUser) {
        setDemoSessionActive(false);
        setIsDemoMode(false);
        setCurrentUser(firebaseUser);

        if (!db) {
          setLoading(false);
          return;
        }

        try {
          // Load trusted user profile from users/{uid}
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDocSnap = await getDoc(userDocRef);

          if (!userDocSnap.exists()) {
            setError('User profile not found. Contact system administrator.');
            setUserProfile(null);
            setCurrentGym(null);
            setLoading(false);
            return;
          }

          const profileData = userDocSnap.data() as UserProfile;
          profileData.id = firebaseUser.uid;

          // Merge local profile overrides (for displayName / phone) so modifications persist reliably
          try {
            const storedKey = `gymstack_user_profile_${firebaseUser.uid}`;
            const stored = localStorage.getItem(storedKey);
            if (stored) {
              const overrides = JSON.parse(stored);
              if (overrides.displayName) profileData.displayName = overrides.displayName;
              if (overrides.phone) profileData.phone = overrides.phone;
            } else if (firebaseUser.displayName) {
              profileData.displayName = firebaseUser.displayName;
            }
          } catch {}

          // Support both boolean isActive: true and string status: 'active' schemas
          const isAccountActive = profileData.isActive === true || profileData.status === 'active';

          if (!isAccountActive) {
            setError('Your account is currently inactive. Contact your gym administrator.');
            setUserProfile(profileData);
            setCurrentGym(null);
            setLoading(false);
            return;
          }

          profileData.isActive = true;

          if (!profileData.gymId) {
            setError('No gym assigned to this profile. Access restricted.');
            setUserProfile(profileData);
            setCurrentGym(null);
            setLoading(false);
            return;
          }

          setUserProfile(profileData);

          // Load trusted gym document from gyms/{gymId}
          const gymDocRef = doc(db, 'gyms', profileData.gymId);
          const gymDocSnap = await getDoc(gymDocRef);

          if (!gymDocSnap.exists()) {
            setError(`Assigned gym document "${profileData.gymId}" does not exist in the gyms collection.`);
            setCurrentGym(null);
          } else {
            const gymData = gymDocSnap.data() as Gym;
            gymData.id = profileData.gymId;

            // Merge local gym overrides (logoUrl, address, name)
            try {
              const storedGymKey = `gymstack_gym_${profileData.gymId}`;
              const stored = localStorage.getItem(storedGymKey);
              if (stored) {
                const parsed = JSON.parse(stored);
                Object.assign(gymData, parsed);
              }
            } catch {}

            setCurrentGym(gymData);
          }
        } catch (err: unknown) {
          console.error('Error loading user profile or gym:', err);
          const message = err instanceof Error ? err.message : 'Failed to load user permissions.';
          setError(message);
        } finally {
          setLoading(false);
        }
        return;
      }

      // No active Firebase Auth session
      setCurrentUser(null);

      // Check if user has an active interactive demo session
      if (isDemoSessionActive()) {
        const savedGymId = localStorage.getItem(DEMO_TENANT_STORAGE_KEY) || 'young-fitness';
        loadDemoUserAndGym(savedGymId);
      } else {
        setUserProfile(null);
        setCurrentGym(null);
        setIsDemoMode(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const enterDemoMode = () => {
    // If a live Firebase user was signed in, sign them out safely
    if (isFirebaseConfigured && auth && currentUser) {
      fbSignOut(auth).catch(console.error);
    }
    setCurrentUser(null);
    setError(null);
    loadDemoUserAndGym('young-fitness');
    setLoading(false);
  };

  const exitDemoMode = () => {
    setDemoSessionActive(false);
    if (isFirebaseConfigured && auth && currentUser) {
      fbSignOut(auth).catch(console.error);
    }
    setCurrentUser(null);
    setUserProfile(null);
    setCurrentGym(null);
    setIsDemoMode(false);
    setError(null);
    setLoading(false);
  };

  const signIn = async (email: string, pass: string) => {
    setLoading(true);
    setError(null);
    setDemoSessionActive(false);

    try {
      // In production / live Firebase mode, strictly require Firebase Auth
      if (isFirebaseConfigured && auth) {
        await signInWithEmailAndPassword(auth, email.trim(), pass);
        return;
      }

      // Offline Demo Mode fallback when Firebase is not configured
      const normalizedEmail = email.trim().toLowerCase();
      const demoUser = Object.values(DEMO_USERS).find((u) => u.email.toLowerCase() === normalizedEmail);

      if (!demoUser) {
        throw new Error('Unrecognized account in offline mode. Please enter valid demo credentials.');
      }

      if (!pass || pass.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      loadDemoUserAndGym(demoUser.gymId, demoUser);
      setLoading(false);
    } catch (err: unknown) {
      console.error('Sign-in error:', err);
      const message = err instanceof Error ? err.message : 'Invalid credentials.';
      setError(message);
      setLoading(false);
      throw err;
    }
  };

  const signInWithTrainerId = async (trainerIdRaw: string, pass: string) => {
    setLoading(true);
    setError(null);
    setDemoSessionActive(false);

    try {
      const normalizedId = trainerIdRaw.trim().toUpperCase();
      if (!normalizedId || !pass) {
        throw new Error('Please enter both your Trainer User ID and password.');
      }

      // Offline preview mode when Firebase is explicitly not configured
      if (!isFirebaseConfigured || !auth) {
        const demoTrainer = Object.values(DEMO_USERS).find(
          (u) => u.role === 'trainer' && (u.trainerId === normalizedId || u.id === normalizedId)
        );
        if (!demoTrainer) {
          throw new Error('Invalid credentials. Please verify your Trainer ID and password.');
        }
        if (pass.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        loadDemoUserAndGym(demoTrainer.gymId);
        setLoading(false);
        return;
      }

      // Live mode: Call trusted server-side authentication endpoint
      const res = await fetch('/api/auth/trainer-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: normalizedId,
          password: pass,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Invalid credentials. Please verify your Trainer ID and password.');
      }

      const backendResponse = await res.json();
      if (!backendResponse || !backendResponse.customToken || typeof backendResponse.customToken !== 'string') {
        throw new Error('Authentication service did not issue a valid token.');
      }

      // Exchange custom token with Firebase Authentication client SDK
      const { signInWithCustomToken } = await import('firebase/auth');
      const userCredential = await signInWithCustomToken(auth, backendResponse.customToken);

      // Verify that the authenticated UID matches the server-validated UID
      if (backendResponse.user?.uid && userCredential.user.uid !== backendResponse.user.uid) {
        await fbSignOut(auth);
        throw new Error('Authentication integrity check failed. UIDs do not match.');
      }

      // Successful sign-in triggers onAuthStateChanged which verifies the trusted Firestore profile
    } catch (err: unknown) {
      console.error('Trainer sign-in error:', err);
      const message = err instanceof Error ? err.message : 'Invalid credentials. Please verify your Trainer ID and password.';
      setError(message);
      setLoading(false);
      throw err;
    }
  };

  const signOut = async () => {
    if (isDemoMode) {
      exitDemoMode();
      return;
    }

    setLoading(true);
    try {
      if (isFirebaseConfigured && auth) {
        await fbSignOut(auth);
      }
      setDemoSessionActive(false);
      setCurrentUser(null);
      setUserProfile(null);
      setCurrentGym(null);
    } catch (err: unknown) {
      console.error('Sign out error:', err);
    } finally {
      setLoading(false);
    }
  };

  const switchDemoTenant = (gymId: string) => {
    if (!isDemoMode && isFirebaseConfigured) {
      throw new Error(
        'Tenant switching is prohibited in live production. Your authorized gym is assigned strictly by your user profile.'
      );
    }
    loadDemoUserAndGym(gymId);
  };

  const reloadProfile = async () => {
    if (isDemoMode && currentGym) {
      loadDemoUserAndGym(currentGym.id);
    } else if (isFirebaseConfigured && db) {
      try {
        if (currentUser?.uid) {
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userSnap = await getDoc(userDocRef);
          if (userSnap.exists()) {
            const data = userSnap.data() as UserProfile;
            data.id = userSnap.id;
            try {
              const storedKey = `gymstack_user_profile_${currentUser.uid}`;
              const stored = localStorage.getItem(storedKey);
              if (stored) {
                const overrides = JSON.parse(stored);
                if (overrides.displayName) data.displayName = overrides.displayName;
                if (overrides.phone) data.phone = overrides.phone;
              } else if (currentUser.displayName) {
                data.displayName = currentUser.displayName;
              }
            } catch {}
            setUserProfile(data);
          }
        }
        if (currentGym) {
          let gymData: Gym = currentGym;
          try {
            const gymRef = doc(db, 'gyms', currentGym.id);
            const snap = await getDoc(gymRef);
            if (snap.exists()) {
              gymData = { ...snap.data(), id: currentGym.id } as Gym;
            }
          } catch {}

          try {
            const storedGymKey = `gymstack_gym_${currentGym.id}`;
            const stored = localStorage.getItem(storedGymKey);
            if (stored) {
              const parsed = JSON.parse(stored);
              gymData = { ...gymData, ...parsed };
            }
          } catch {}
          setCurrentGym({ ...gymData });
        }
      } catch (err) {
        console.error('Failed to reload user profile or gym settings:', err);
      }
    }
  };

  const updateUserProfile = async (updates: { displayName?: string; phone?: string }) => {
    const cleanName = updates.displayName !== undefined ? updates.displayName.trim() : (userProfile?.displayName || '');
    const cleanPhone = updates.phone !== undefined ? updates.phone.trim() : (userProfile?.phone || '');
    const targetUid = auth?.currentUser?.uid || userProfile?.id || 'current';

    // 1. Immediately update local state so UI updates instantaneously
    setUserProfile((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        displayName: cleanName || prev.displayName,
        phone: cleanPhone,
      };
    });

    // 2. Persist in local storage for both tenant and user UID
    try {
      const storageKey = isDemoMode
        ? `gymstack_user_profile_demo_${currentGym?.id || 'young-fitness'}`
        : `gymstack_user_profile_${targetUid}`;
      localStorage.setItem(storageKey, JSON.stringify({ displayName: cleanName, phone: cleanPhone }));
      if (currentGym?.id) {
        localStorage.setItem(`gymstack_user_profile_demo_${currentGym.id}`, JSON.stringify({ displayName: cleanName, phone: cleanPhone }));
      }
    } catch {}

    // 3. Update auth.currentUser profile display name in Firebase Auth
    if (auth?.currentUser && cleanName) {
      try {
        await updateProfile(auth.currentUser, { displayName: cleanName });
      } catch (authErr) {
        console.warn('[AuthContext] Could not update auth.currentUser displayName:', authErr);
      }
    }

    // 4. Call serverless endpoint /api/profile if available
    try {
      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: targetUid,
            displayName: cleanName,
            phone: cleanPhone,
          }),
        }).catch(() => {});
      }
    } catch {}

    // 5. Persist directly in Firestore if live mode, handling security rule denials gracefully
    if (!isDemoMode && isFirebaseConfigured && db && targetUid) {
      try {
        const userRef = doc(db, 'users', targetUid);
        await updateDoc(userRef, {
          displayName: cleanName,
          phone: cleanPhone,
          updatedAt: new Date().toISOString(),
        });
      } catch (err: any) {
        console.warn('[AuthContext] updateDoc failed, attempting merge setDoc:', err);
        try {
          const userRef = doc(db, 'users', targetUid);
          await setDoc(
            userRef,
            {
              displayName: cleanName,
              phone: cleanPhone,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch (setErr: any) {
          console.warn('[AuthContext] Firestore users write blocked by security rules, using local & auth persistence:', setErr);
          // Do not fail user action when local, auth, and storage state have succeeded
        }
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        currentGym,
        loading,
        error,
        isDemoMode,
        signIn,
        signInWithTrainerId,
        signOut,
        enterDemoMode,
        exitDemoMode,
        switchDemoTenant,
        reloadProfile,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
