import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, ShieldCheck, Dumbbell, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isFirebaseConfigured, auth } from '../../config/firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useToast } from '../../context/ToastContext';

export const Login: React.FC = () => {
  const { signIn, enterDemoMode, userProfile, currentGym } = useAuth();
  const { success, error, info } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // If already logged in, redirect directly to dashboard
  useEffect(() => {
    if (userProfile && currentGym) {
      navigate('/', { replace: true });
    }
  }, [userProfile, currentGym, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      error('Missing credentials', 'Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      await signIn(email, password);
      success('Welcome Back', 'Successfully authenticated into SR CODE LABS FitCore SaaS.');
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
        'Please enter your account email address above, then click "Forgot password?".'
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
        'In preview mode: Contact your SR CODE LABS system administrator to update credentials.'
      );
    }
  };

  const handleExploreDemo = () => {
    enterDemoMode();
    success(
      'Interactive Demo Activated',
      'Welcome to FitCore Sandbox! You can now explore all modules with isolated sample data.'
    );
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col justify-center py-12 sm:px-6 lg:px-8 selection:bg-brand-500 selection:text-white">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-navy-900 text-white shadow-elevated mb-4 ring-4 ring-brand-500/10">
          <Dumbbell className="w-7 h-7 text-brand-500" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
          SR CODE LABS
        </h1>
        <p className="mt-1 text-xs text-navy-600 font-semibold tracking-wide uppercase">
          FitCore Gym Management SaaS Platform
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-dropdown rounded-2xl border border-surface-border sm:px-10">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-navy-900">Sign in to your account</h2>
            <p className="text-xs text-navy-500 mt-1">
              Enter your credentials to access your gym workspace.
            </p>
          </div>

          {/* Real Firebase Authentication Form */}
          <form className="space-y-4" onSubmit={handleSubmit}>
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@yourgym.com"
              leftIcon={<Mail className="w-4 h-4 text-navy-400" />}
              autoComplete="email"
              required
            />

            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={<Lock className="w-4 h-4 text-navy-400" />}
              autoComplete="current-password"
              required
            />

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-navy-600 select-none">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded border-surface-border text-brand-500 focus:ring-brand-500/30"
                />
                <span>Remember session</span>
              </label>
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={isResetting}
                className="text-brand-600 font-semibold hover:text-brand-700 hover:underline transition-colors focus:outline-none"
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
              Sign In to Dashboard
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-surface-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-navy-400 font-semibold tracking-wider text-[11px]">
                Or preview platform
              </span>
            </div>
          </div>

          {/* Interactive Demo Single Premium CTA */}
          <button
            type="button"
            onClick={handleExploreDemo}
            className="w-full group text-left p-4 rounded-xl border border-surface-border hover:border-brand-500/60 bg-gradient-to-br from-surface-bg/70 via-white to-brand-50/20 hover:bg-white hover:shadow-subtle transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-600 flex items-center justify-center flex-shrink-0 group-hover:bg-brand-500 group-hover:text-white transition-all duration-200">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <span className="block text-sm font-bold text-navy-900 group-hover:text-brand-600 transition-colors">
                    Explore Interactive Demo
                  </span>
                  <p className="text-xs text-navy-500 mt-1 leading-relaxed">
                    Explore FitCore with a sample gym and sample records. No account required.
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-navy-400 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
            </div>
          </button>
        </div>

        {/* Security & Multi-tenant Architecture Notice */}
        <div className="mt-6 text-center text-xs text-navy-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-brand-600" />
          <span>Enterprise Multi-Tenant Security • Strict Data Partitioning</span>
        </div>

        <p className="mt-2 text-center text-[11px] text-navy-400">
          Powered by <strong className="font-semibold text-navy-600">SR CODE LABS</strong> • Commercial Gym Management SaaS
        </p>
      </div>
    </div>
  );
};
