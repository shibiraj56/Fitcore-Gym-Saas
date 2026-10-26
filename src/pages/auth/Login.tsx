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
import { useToast } from '../../context/ToastContext';
import { GymStackIcon } from '../../components/common/GymStackLogo';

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
    <div className="min-h-screen bg-[#0B0A10] relative overflow-hidden flex flex-col justify-center py-12 sm:px-6 lg:px-8 selection:bg-brand-500 selection:text-white">
      {/* Ambient background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[380px] bg-brand-500/10 blur-[130px] rounded-full pointer-events-none" />

      {/* Brand Header */}
      <div className="relative sm:mx-auto sm:w-full sm:max-w-md text-center z-10">
        <div className="inline-flex items-center justify-center mb-3">
          <GymStackIcon size="2xl" variant="gradient" className="shadow-violet-subtle" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Gym<span className="text-brand-400">Stack</span>
        </h1>
        <p className="mt-1 text-xs text-navy-400 font-bold tracking-widest uppercase">
          Gym Management Platform
        </p>
        <p className="text-xs text-brand-400 font-medium italic mt-0.5">
          Your Gym. Everything Connected.
        </p>
      </div>

      <div className="relative mt-7 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0 z-10">
        <div className="bg-[#17151F] py-8 px-6 shadow-2xl rounded-2xl border border-[#302B3C] sm:px-10">
          {/* Header Title */}
          <div className="mb-5 text-left">
            <h2 className="text-lg font-bold text-white">Sign in to your account</h2>
            <p className="text-xs text-navy-400 mt-1">
              Select your role and authenticate to access your gym tenant workspace.
            </p>
          </div>

          {/* Role Mode Selector Tabs */}
          <div className="grid grid-cols-2 p-1 bg-[#100F17] rounded-xl border border-[#302B3C] mb-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab('owner');
                setPassword('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'owner'
                  ? 'bg-[#201D2B] text-white shadow-violet-subtle border border-brand-500/40'
                  : 'text-navy-400 hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5 text-brand-400" />
              <span>Owner (Email)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('trainer');
                setPassword('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'trainer'
                  ? 'bg-[#201D2B] text-white shadow-violet-subtle border border-brand-500/40'
                  : 'text-navy-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 text-brand-400" />
              <span>Trainer (User ID)</span>
            </button>
          </div>

          {/* 1. Owner Login Form (Email + Password via Firebase Auth) */}
          {activeTab === 'owner' && (
            <form className="space-y-4" onSubmit={handleOwnerSubmit}>
              <Input
                label="Owner Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@youngfitness.in"
                leftIcon={<Mail className="w-4 h-4 text-navy-400" />}
                autoComplete="email"
                required
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                leftIcon={<Lock className="w-4 h-4 text-navy-400" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 text-navy-400 hover:text-white focus:outline-none transition-colors"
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
                <label className="flex items-center gap-2 cursor-pointer text-navy-300 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#302B3C] bg-[#201D2B] text-brand-500 focus:ring-brand-500/30"
                  />
                  <span>Remember session</span>
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={isResetting}
                  className="text-brand-400 font-semibold hover:text-brand-300 hover:underline transition-colors focus:outline-none"
                >
                  {isResetting ? 'Sending...' : 'Forgot password?'}
                </button>
              </div>

              <Button
                type="submit"
                className="w-full mt-2"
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
            <form className="space-y-4" onSubmit={handleTrainerSubmit}>
              <Input
                label="Trainer User ID"
                type="text"
                value={trainerId}
                onChange={(e) => setTrainerId(e.target.value.toUpperCase())}
                placeholder="e.g. YF-TR-001 or YZ-TR-001"
                leftIcon={<UserCheck className="w-4 h-4 text-navy-400" />}
                autoComplete="username"
                required
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                leftIcon={<Lock className="w-4 h-4 text-navy-400" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 text-navy-400 hover:text-white focus:outline-none transition-colors"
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
                <label className="flex items-center gap-2 cursor-pointer text-navy-300 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#302B3C] bg-[#201D2B] text-brand-500 focus:ring-brand-500/30"
                  />
                  <span>Remember session</span>
                </label>
              </div>

              <div className="p-2.5 rounded-lg bg-[#201D2B] border border-[#302B3C] text-[11px] text-navy-300 flex items-start gap-2">
                <KeyRound className="w-3.5 h-3.5 text-brand-400 flex-shrink-0 mt-0.5" />
                <span>
                  Trainer IDs are issued by gym administration. Passwords are securely hashed with PBKDF2 SHA-512.
                </span>
              </div>

              <Button
                type="submit"
                className="w-full mt-2"
                size="lg"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In as Trainer
              </Button>
            </form>
          )}

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#302B3C]" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#17151F] px-3 text-navy-400 font-semibold tracking-wider text-[10px]">
                Or Explore Sandbox
              </span>
            </div>
          </div>

          {/* Interactive Demo Single Premium CTA */}
          <button
            type="button"
            onClick={handleExploreDemo}
            className="w-full group text-left p-4 rounded-xl border border-[#302B3C] hover:border-brand-500/50 bg-[#201D2B] hover:bg-[#292536] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-brand-500/20 border border-brand-500/30 text-brand-300 flex items-center justify-center flex-shrink-0 group-hover:bg-brand-500 group-hover:text-white transition-all duration-200 shadow-violet-subtle">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="block text-sm font-bold text-white group-hover:text-brand-300 transition-colors">
                      Interactive Demo (Sample Data)
                    </span>
                    <span className="text-[9px] font-mono font-bold bg-brand-500/20 text-brand-300 border border-brand-500/30 px-1.5 py-0.5 rounded">
                      SANDBOX
                    </span>
                  </div>
                  <p className="text-xs text-navy-400 mt-1 leading-relaxed">
                    Explore GymStack with pre-loaded mock gyms and simulated records. No live credentials required.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-navy-400 group-hover:text-brand-300 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
            </div>
          </button>
        </div>

        {/* Security & Multi-tenant Architecture Notice */}
        <div className="mt-6 text-center text-xs text-navy-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-brand-400" />
          <span>Enterprise Multi-Tenant Security • Strict Tenant Data Partitioning</span>
        </div>

        <p className="mt-2 text-center text-[11px] text-navy-400">
          Powered by <strong className="font-semibold text-navy-300">SR CODE LABS</strong> • Commercial Gym Management Platform
        </p>
      </div>
    </div>
  );
};
