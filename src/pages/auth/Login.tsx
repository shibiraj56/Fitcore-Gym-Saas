import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  UserCheck,
  KeyRound,
  Eye,
  EyeOff,
  Building2,
  IdCard,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isFirebaseConfigured, auth } from '../../config/firebase';
import {
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'firebase/auth';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Card } from '../../components/common/Card';
import { useToast } from '../../context/ToastContext';
import { GymStackIcon, GymStackLogo } from '../../components/common/GymStackLogo';
import { clsx } from 'clsx';

type LoginTab = 'owner' | 'trainer';

const REMEMBER_ME_KEY = 'gymstack_remember_session';
const SAVED_EMAIL_KEY = 'gymstack_saved_email';
const SAVED_TRAINER_KEY = 'gymstack_saved_trainer_id';

export const Login: React.FC = () => {
  const { signIn, signInWithTrainerId, enterDemoMode, userProfile, currentGym } = useAuth();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<LoginTab>('owner');
  const [email, setEmail] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Preload remembered credentials on initial mount
  useEffect(() => {
    try {
      const storedRemember = localStorage.getItem(REMEMBER_ME_KEY);
      if (storedRemember !== null) {
        setRememberMe(storedRemember === 'true');
      }
      const savedEmail = localStorage.getItem(SAVED_EMAIL_KEY);
      if (savedEmail) setEmail(savedEmail);
      const savedTrainer = localStorage.getItem(SAVED_TRAINER_KEY);
      if (savedTrainer) setTrainerId(savedTrainer);
    } catch {
      // ignore storage access issues
    }
  }, []);

  // If already logged in, redirect directly to dashboard
  useEffect(() => {
    if (userProfile && currentGym) {
      navigate('/', { replace: true });
    }
  }, [userProfile, currentGym, navigate]);

  const applyPersistence = async () => {
    if (isFirebaseConfigured && auth) {
      try {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence
        );
      } catch (err) {
        console.warn('Could not set auth persistence mode:', err);
      }
    }
  };

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      error('Missing credentials', 'Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      await applyPersistence();
      await signIn(email, password);

      // Persist / clear remembered session
      try {
        localStorage.setItem(REMEMBER_ME_KEY, String(rememberMe));
        if (rememberMe) {
          localStorage.setItem(SAVED_EMAIL_KEY, email.trim());
        } else {
          localStorage.removeItem(SAVED_EMAIL_KEY);
        }
      } catch {}

      success('Welcome Back', 'Successfully authenticated into GymStack.');
      navigate('/');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Invalid credentials. Please verify your email and password.';
      error('Authentication Failed', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTrainerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trainerId || !password) {
      error('Missing credentials', 'Please enter your Trainer User ID and password.');
      return;
    }

    setIsLoading(true);
    try {
      await applyPersistence();
      await signInWithTrainerId(trainerId, password);

      // Persist / clear remembered session
      try {
        localStorage.setItem(REMEMBER_ME_KEY, String(rememberMe));
        if (rememberMe) {
          localStorage.setItem(SAVED_TRAINER_KEY, trainerId.trim().toUpperCase());
        } else {
          localStorage.removeItem(SAVED_TRAINER_KEY);
        }
      } catch {}

      success('Welcome Trainer', 'Successfully authenticated into GymStack.');
      navigate('/');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Invalid credentials. Please verify your Trainer ID and password.';
      error('Authentication Failed', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      info(
        'Email Required',
        'Please enter your owner email address in the field above, then click "Forgot password?".'
      );
      return;
    }

    if (isFirebaseConfigured && auth) {
      setIsResetting(true);
      try {
        await sendPasswordResetEmail(auth, email.trim());
        success(
          'Password Reset Email Sent',
          `Instructions to reset your password have been dispatched to ${email.trim()}.`
        );
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not send password reset email. Contact your administrator.';
        error('Reset Request Failed', msg);
      } finally {
        setIsResetting(false);
      }
    } else {
      info(
        'Password Reset',
        'Interactive Demo / Sandbox mode: Live password resets require connected production Firebase Authentication.'
      );
    }
  };

  const handleExploreDemo = () => {
    enterDemoMode();
    success(
      'Interactive Demo Activated',
      'Welcome to the GymStack Sandbox! Explore Young Fitness and Young Zone with sample records.'
    );
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] relative overflow-hidden flex flex-col justify-center py-12 sm:px-6 lg:px-8 selection:bg-[#7C3AED] selection:text-white">
      {/* Ambient background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#7C3AED]/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[300px] bg-[#7C3AED]/5 blur-[100px] rounded-full pointer-events-none translate-x-1/3 translate-y-1/3" />

      {/* Brand Header */}
      <div className="relative sm:mx-auto sm:w-full sm:max-w-md text-center z-10 mb-8">
        <div className="flex flex-col items-center justify-center">
          <GymStackLogo
            variant="full"
            size="2xl"
            showTagline={true}
            className="mb-2 drop-shadow-xs"
          />
          {/* Accessible semantics & metadata */}
          <h1 className="sr-only">GymStack — Gym Management Platform</h1>
          <p className="sr-only">Your Gym. Everything Connected.</p>
          <div className="hidden">
            <GymStackIcon size="sm" alt="GymStack" />
            <span>Gym<span className="text-brand-500">Stack</span></span>
            <span>Gym Management Platform</span>
            <span>Your Gym. Everything Connected.</span>
          </div>
        </div>
      </div>

      <div className="relative mt-2 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0 z-10">
        <Card variant="elevated" className="p-8 sm:p-10 bg-white border border-[#E8EAF1] shadow-[0_10px_30px_rgba(16,24,40,0.06)] rounded-2xl">
          {/* Header Title */}
          <div className="mb-8 text-center">
            <h2 className="text-xl sm:text-2xl font-bold text-[#171827]">Sign in to your account</h2>
            <p className="text-xs text-[#667085] mt-2">
              Select your role and authenticate to access your gym tenant workspace.
            </p>
          </div>

          {/* Role Mode Selector Tabs */}
          <div className="grid grid-cols-3 p-1 bg-[#F8F9FC] rounded-xl border border-[#E8EAF1] mb-6 gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('owner');
                setPassword('');
              }}
              className={clsx(
                'flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all',
                activeTab === 'owner'
                  ? 'bg-white text-[#171827] shadow-xs border border-[#E8EAF1]'
                  : 'text-[#667085] hover:text-[#171827]'
              )}
            >
              <Mail className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
              <span className="truncate">Owner (Email)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('trainer');
                setPassword('');
              }}
              className={clsx(
                'flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all',
                activeTab === 'trainer'
                  ? 'bg-white text-[#171827] shadow-xs border border-[#E8EAF1]'
                  : 'text-[#667085] hover:text-[#171827]'
              )}
            >
              <KeyRound className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
              <span className="truncate">Trainer (User ID)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('/portal');
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all text-[#667085] hover:text-[#171827] hover:bg-white"
            >
              <IdCard className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
              <span className="truncate">Member (Member ID)</span>
            </button>
          </div>

          {/* 1. Owner Login Form (Email + Password via Firebase Auth) */}
          {activeTab === 'owner' && (
            <form className="space-y-5" onSubmit={handleOwnerSubmit}>
              <Input
                label="Owner Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@youngfitness.in"
                leftIcon={<Mail className="w-4 h-4 text-[#98A2B3]" />}
                autoComplete="email"
                required
                autoFocus
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                leftIcon={<Lock className="w-4 h-4 text-[#98A2B3]" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 text-[#667085] hover:text-[#171827] focus:outline-none transition-colors"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                }
                autoComplete="current-password"
                required
              />

              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-[#475467] select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#D0D5DD] bg-white text-[#7C3AED] focus:ring-[#7C3AED]/30 w-4 h-4"
                  />
                  <span>Remember session</span>
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={isResetting}
                  className="text-[#7C3AED] font-semibold hover:text-[#6D28D9] hover:underline transition-colors focus:outline-none"
                >
                  {isResetting ? 'Sending...' : 'Forgot password?'}
                </button>
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In as Owner
              </Button>
            </form>
          )}

          {/* 2. Trainer Login Form (User ID + Password via Trusted Backend & Custom Token) */}
          {activeTab === 'trainer' && (
            <form className="space-y-5" onSubmit={handleTrainerSubmit}>
              <Input
                label="Trainer User ID"
                type="text"
                value={trainerId}
                onChange={(e) => setTrainerId(e.target.value.toUpperCase())}
                placeholder="e.g. YF-TR-001 or YZ-TR-001"
                leftIcon={<UserCheck className="w-4 h-4 text-[#98A2B3]" />}
                autoComplete="username"
                required
                autoFocus
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                leftIcon={<Lock className="w-4 h-4 text-[#98A2B3]" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 text-[#667085] hover:text-[#171827] focus:outline-none transition-colors"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                }
                autoComplete="current-password"
                required
              />

              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-[#475467] select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#D0D5DD] bg-white text-[#7C3AED] focus:ring-[#7C3AED]/30 w-4 h-4"
                  />
                  <span>Remember session</span>
                </label>
              </div>

              <div className="p-3 rounded-lg bg-[#F8F9FC] border border-[#E8EAF1] text-[11px] text-[#475467] flex items-start gap-2">
                <KeyRound className="w-4 h-4 text-[#7C3AED] flex-shrink-0 mt-0.5" />
                <span>
                  Trainer IDs are issued by gym administration. Passwords are securely hashed with PBKDF2 SHA-512.
                </span>
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In as Trainer
              </Button>
            </form>
          )}

          {/* Member Portal Access Link */}
          <div className="mt-6 pt-4 border-t border-[#E8EAF1]">
            <button
              type="button"
              onClick={() => navigate('/portal')}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-[#F8F9FC] hover:bg-white border border-[#E8EAF1] hover:border-[#7C3AED]/40 hover:shadow-xs transition-all group"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#F3EEFF] border border-[#7C3AED]/20 text-[#7C3AED] group-hover:bg-[#7C3AED] group-hover:text-white transition-colors">
                  <IdCard className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold text-[#171827] group-hover:text-[#7C3AED] transition-colors">
                    Looking for Member Login?
                  </div>
                  <div className="text-[11px] text-[#667085]">
                    Access your attendance & plan with Member ID &rarr;
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#667085] group-hover:text-[#7C3AED] group-hover:translate-x-0.5 transition-all" />
            </button>
          </div>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E8EAF1]" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-[#667085] font-semibold tracking-wider text-[10px]">
                Or Explore Sandbox
              </span>
            </div>
          </div>

          {/* Interactive Demo Single Premium CTA */}
          <button
            type="button"
            onClick={handleExploreDemo}
            className="w-full group text-left p-4 rounded-xl border border-[#E8EAF1] hover:border-[#7C3AED]/50 bg-white hover:bg-[#F8F9FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200 bg-[#F3EEFF] border border-[#7C3AED]/20 text-[#7C3AED] group-hover:bg-[#7C3AED] group-hover:text-white shadow-xs">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="block text-sm font-bold text-[#171827] group-hover:text-[#7C3AED] transition-colors">
                      Interactive Demo (Sample Data)
                    </span>
                    <span className="text-[9px] font-mono font-bold bg-[#F3EEFF] text-[#7C3AED] border border-[#7C3AED]/20 px-1.5 py-0.5 rounded">
                      SANDBOX
                    </span>
                  </div>
                  <p className="text-xs text-[#667085] mt-1 leading-relaxed">
                    Explore GymStack with pre-loaded mock gyms and simulated records. No live credentials required.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#667085] group-hover:text-[#7C3AED] group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
            </div>
          </button>
        </Card>

        {/* Security & Multi-tenant Architecture Notice */}
        <div className="mt-6 text-center text-xs text-[#667085] flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#7C3AED]" />
          <span>Enterprise Multi-Tenant Security • Strict Tenant Data Partitioning</span>
        </div>

        <p className="mt-2 text-center text-[11px] text-[#667085]">
          Powered by <strong className="font-semibold text-[#171827]">SR CODE LABS</strong> • Commercial Gym Management Platform
        </p>

        {/* Version badge */}
        <div className="mt-4 text-center">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#E8EAF1] text-[10px] font-mono text-[#667085] shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
            v2.0.0
          </span>
        </div>
      </div>
    </div>
  );
};