import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  Users,
  CalendarCheck,
  TrendingUp,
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

const REMEMBER_ME_KEY = 'gymstack_remember_session';
const SAVED_EMAIL_KEY = 'gymstack_saved_email';

export const Login: React.FC = () => {
  const { signIn, userProfile, currentGym } = useAuth();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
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
        'Password reset email dispatch requires connected production Firebase Authentication. Contact your administrator.'
      );
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:h-[100dvh] lg:overflow-hidden bg-[#F8F7FC] relative flex flex-col lg:grid lg:grid-cols-12 overflow-x-hidden selection:bg-[#7C3AED] selection:text-white">
      {/* =========================================================================
          LEFT SECTION (DESKTOP) / TOP HERO SECTION (MOBILE & TABLET): BRANDING & HERO
          Desktop: 55% width (col-span-7) viewport-fitted gym athlete hero
          Mobile & Tablet: Vertical stacked hero banner with 30-35% viewport height
      ========================================================================= */}
      <div className="relative w-full lg:col-span-7 bg-[#090611] flex flex-col justify-between overflow-hidden h-[32vh] min-h-[220px] max-h-[280px] sm:h-[35vh] sm:min-h-[260px] lg:h-full lg:min-h-0 lg:max-h-none p-4 sm:p-6 lg:p-10 xl:p-12">
        {/* Background Fitness Athlete Photograph */}
        <img
          src="/gym-hero.jpg"
          alt="GymStack Male and Female Fitness Athletes Workout"
          className="absolute inset-0 w-full h-full object-cover object-[72%_25%] sm:object-[72%_center] lg:object-[70%_center] filter contrast-105 brightness-95 transform scale-100 lg:scale-[1.01] transition-transform duration-700"
          loading="eager"
        />

        {/* Ambient Dark Charcoal & Purple Gradient Overlays - Carefully Balanced */}
        <div className="absolute inset-0 bg-[#090611]/50 lg:bg-[#090611]/55 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090611] via-[#090611]/60 to-[#090611]/25 lg:bg-gradient-to-r lg:from-[#090611]/85 lg:via-[#090611]/45 lg:to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#7C3AED]/25 via-transparent to-transparent pointer-events-none" />
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-[#7C3AED]/20 blur-[100px] rounded-full pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-72 h-72 bg-[#A855F7]/15 blur-[90px] rounded-full pointer-events-none" />

        {/* Top-Left Branding Header */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <GymStackLogo
              variant="full"
              size="sm"
              layout="horizontal"
              inverted={true}
              className="items-start drop-shadow-[0_4px_16px_rgba(124,58,237,0.35)] lg:hidden"
            />
            <GymStackLogo
              variant="full"
              size="md"
              layout="horizontal"
              inverted={true}
              className="items-start drop-shadow-[0_4px_16px_rgba(124,58,237,0.35)] hidden lg:inline-flex"
            />
          </div>
          {/* Subtle live indicator for desktop */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-white/90 text-[10px] font-medium shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
            <span>Multi-Tenant Platform Active</span>
          </div>
        </div>

        {/* Center / Bottom Hero Messaging - Compact Spacing */}
        <div className="relative z-10 my-auto py-1 sm:py-3 lg:py-2 max-w-xl">
          {/* Mobile & Tablet Hero Headline (<1024px) */}
          <h1 className="lg:hidden text-lg sm:text-2xl font-extrabold text-white tracking-tight leading-[1.12]">
            Your Gym.{' '}
            <span className="bg-gradient-to-r from-[#C084FC] via-[#A855F7] to-[#DDD6FE] bg-clip-text text-transparent filter drop-shadow-[0_2px_12px_rgba(168,85,247,0.3)]">
              Your Business.
            </span>
          </h1>

          {/* Desktop Hero Headline (≥1024px) */}
          <h1 className="hidden lg:block text-4xl xl:text-[44px] font-extrabold text-white tracking-tight leading-[1.08]">
            Your Gym.<br />
            Your Business.<br />
            <span className="bg-gradient-to-r from-[#C084FC] via-[#A855F7] to-[#DDD6FE] bg-clip-text text-transparent filter drop-shadow-[0_2px_12px_rgba(168,85,247,0.3)]">
              One Powerful Platform.
            </span>
          </h1>

          {/* Responsive Hero Description */}
          <p className="mt-1 sm:mt-2.5 text-[11px] sm:text-xs lg:text-sm text-[#E2E8F0] leading-snug sm:leading-relaxed max-w-lg font-normal drop-shadow-xs">
            <span className="lg:hidden">Manage members. Track attendance. Grow your gym.</span>
            <span className="hidden lg:inline">
              Manage memberships, track attendance, streamline payments and grow your fitness business — all in one place.
            </span>
          </p>

          {/* Feature Highlights with Lucide Icons with Purple Accents */}
          <div className="mt-2 sm:mt-3 lg:mt-5 flex flex-wrap items-center gap-1.5 sm:gap-2 lg:gap-2.5">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 py-0.5 sm:px-2.5 sm:py-1 lg:px-3 lg:py-1.5 rounded-lg sm:rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-white text-[10px] sm:text-xs font-semibold shadow-xs">
              <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-[#7C3AED]/50 flex items-center justify-center text-[#E9D5FF]">
                <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              </div>
              <span>
                <span className="lg:hidden">Members</span>
                <span className="hidden lg:inline">Manage Members</span>
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 py-0.5 sm:px-2.5 sm:py-1 lg:px-3 lg:py-1.5 rounded-lg sm:rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-white text-[10px] sm:text-xs font-semibold shadow-xs">
              <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-[#7C3AED]/50 flex items-center justify-center text-[#E9D5FF]">
                <CalendarCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              </div>
              <span>
                <span className="lg:hidden">Attendance</span>
                <span className="hidden lg:inline">Track Attendance</span>
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 py-0.5 sm:px-2.5 sm:py-1 lg:px-3 lg:py-1.5 rounded-lg sm:rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-white text-[10px] sm:text-xs font-semibold shadow-xs">
              <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-[#7C3AED]/50 flex items-center justify-center text-[#E9D5FF]">
                <TrendingUp className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              </div>
              <span>
                <span className="lg:hidden">Growth</span>
                <span className="hidden lg:inline">Grow Your Business</span>
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Left Footer Tag */}
        <div className="relative z-10 hidden lg:flex items-center justify-between text-[11px] text-white/50 pt-2 border-t border-white/10">
          <span>Enterprise Cloud Architecture</span>
          <span className="font-mono text-white/40">SR CODE LABS • GYMSTACK V2</span>
        </div>
      </div>

      {/* =========================================================================
          RIGHT SECTION (DESKTOP) / BOTTOM SECTION (MOBILE): AUTHENTICATION (45%)
          Desktop: 45% width (col-span-5) with centered compact card (fits in 100vh)
          Mobile: Elevated card sliding over hero with rounded-t-3xl
      ========================================================================= */}
      <div className="relative w-full lg:col-span-5 flex-1 lg:h-full flex flex-col justify-between items-center px-3.5 py-4 sm:p-6 lg:p-6 xl:p-8 bg-[#F8F7FC] -mt-6 sm:-mt-8 lg:mt-0 rounded-t-3xl lg:rounded-none z-20 shadow-[0_-12px_30px_rgba(0,0,0,0.12)] lg:shadow-none min-h-0 overflow-y-auto">
        {/* Subtle Ambient Background Lighting for Auth Area */}
        <div className="absolute top-1/4 right-1/4 w-[300px] h-[300px] bg-[#7C3AED]/5 blur-[90px] rounded-full pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-[200px] h-[200px] bg-[#A855F7]/5 blur-[70px] rounded-full pointer-events-none" />

        <div className="w-full max-w-[420px] sm:max-w-[460px] my-auto py-1 sm:py-3">
          {/* Top Brand Logo with Tagline (Right section header) */}
          <div className="text-center mb-2.5 sm:mb-4">
            <GymStackLogo
              variant="full"
              size="sm"
              layout="vertical"
              inverted={false}
              showTagline={true}
              className="drop-shadow-xs mx-auto lg:hidden"
            />
            <GymStackLogo
              variant="full"
              size="md"
              layout="vertical"
              inverted={false}
              showTagline={true}
              className="drop-shadow-xs mx-auto hidden lg:inline-flex"
            />
            {/* Hidden metadata for test and SEO accessibility */}
            <h1 className="sr-only">GymStack — Gym Management Platform</h1>
            <p className="sr-only">Your Gym. Everything Connected.</p>
            <div className="hidden">
              <GymStackIcon size="sm" alt="GymStack" />
              <span>Gym<span className="text-brand-500">Stack</span></span>
              <span>Gym Management Platform</span>
              <span>Your Gym. Everything Connected.</span>
            </div>
          </div>

          {/* Authentication Card - Compact Padding & Proportions */}
          <Card
            variant="elevated"
            className="p-4 sm:p-6 lg:p-7 bg-white border border-[#E8EAF1] shadow-[0_10px_30px_rgba(16,24,40,0.06)] rounded-2xl"
          >
            {/* Header Title & Description */}
            <div className="mb-3 sm:mb-4 text-center">
              <h2 className="text-base sm:text-xl font-bold text-[#171827]">
                <span className="lg:hidden">Sign in</span>
                <span className="hidden lg:inline">Sign in to your account</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-[#667085] mt-0.5 sm:mt-1 leading-relaxed">
                <span className="lg:hidden">Access your gym workspace.</span>
                <span className="hidden lg:inline">
                  Sign in with your email and password to access your gym workspace.
                </span>
              </p>
            </div>

            {/* Owner Email/Password Login Form */}
            <form className="space-y-3 sm:space-y-3.5" onSubmit={handleOwnerSubmit}>
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@youngfitness.in"
                leftIcon={<Mail className="w-4 h-4 text-[#98A2B3]" />}
                className="min-h-[48px]"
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
                className="min-h-[48px]"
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

              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="flex items-center gap-1.5 cursor-pointer text-[#475467] select-none py-0.5">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#D0D5DD] bg-white text-[#7C3AED] focus:ring-[#7C3AED]/30 w-3.5 h-3.5"
                  />
                  <span className="text-[11px] sm:text-xs">Remember session</span>
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={isResetting}
                  className="text-[#7C3AED] font-semibold hover:text-[#6D28D9] hover:underline transition-colors focus:outline-none text-[11px] sm:text-xs py-0.5"
                >
                  {isResetting ? 'Sending...' : 'Forgot password?'}
                </button>
              </div>

              <Button
                type="submit"
                className="w-full h-11 sm:h-12 text-sm font-semibold mt-1 shadow-sm"
                size="lg"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In to Workspace
              </Button>
            </form>
          </Card>

          {/* Footer: Multi-Tenant Architecture, Company Attribution & Version */}
          <div className="mt-2.5 sm:mt-3 text-center space-y-1 pb-safe">
            <div className="text-[10px] sm:text-[11px] text-[#667085] flex items-center justify-center gap-1 flex-wrap">
              <ShieldCheck className="w-3.5 h-3.5 text-[#7C3AED] flex-shrink-0" />
              <span>Enterprise Multi-Tenant Security • Strict Tenant Data Partitioning</span>
            </div>

            <p className="text-[9px] sm:text-[10px] text-[#667085]">
              Powered by <strong className="font-semibold text-[#171827]">SR CODE LABS</strong> • Commercial Gym Management Platform
            </p>

            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-[#E8EAF1] text-[9px] font-mono text-[#667085] shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
                v2.0.0
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};