import React, { useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { signInWithGoogle } from '../lib/firebase.ts';
import type { UserProfile } from '../types.ts';
import {
  FieldLabel,
  Modal,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
}: {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await apiFetch<{ user: UserProfile }>(
        '/api/auth/firebase-session',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ idToken }),
        }
      );
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be completed.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint =
        mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { fullName: fullName.trim(), email: email.trim(), password }
          : { email: email.trim(), password };

      const res = await apiFetch<{ user: UserProfile }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        mode === 'login'
          ? 'Sign in to StudentHub'
          : 'Create your StudentHub account'
      }
    >
      <p className="mb-4 text-xs font-medium tracking-wide text-[#57534E]">
        Learn. Build. Grow. Get Hired.
      </p>

      <div className="mb-5 flex gap-1 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError('');
          }}
          className={`flex-1 rounded py-1.5 text-sm font-medium transition-colors ${
            mode === 'login'
              ? 'bg-white text-[#1C1917] shadow-xs'
              : 'text-[#57534E] hover:text-[#1C1917]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError('');
          }}
          className={`flex-1 rounded py-1.5 text-sm font-medium transition-colors ${
            mode === 'register'
              ? 'bg-white text-[#1C1917] shadow-xs'
              : 'text-[#57534E] hover:text-[#1C1917]'
          }`}
        >
          Create Account
        </button>
      </div>

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />

      <SecondaryButton
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleLoading || loading}
        className="mb-4 w-full justify-center py-2.5"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        {googleLoading ? 'Connecting with Google...' : 'Continue with Google'}
      </SecondaryButton>

      <div className="relative my-4 flex items-center">
        <div className="flex-grow border-t border-[#E5DFD3]" />
        <span className="mx-3 text-xs text-[#78716C]">or with email</span>
        <div className="flex-grow border-t border-[#E5DFD3]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'register' ? (
          <div>
            <FieldLabel htmlFor="auth-fullname">Full Name</FieldLabel>
            <input
              id="auth-fullname"
              type="text"
              required
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ada Lovelace"
              className={inputClass}
            />
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="auth-email">Email Address</FieldLabel>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
            className={inputClass}
          />
        </div>

        <div>
          <FieldLabel htmlFor="auth-password">Password</FieldLabel>
          <input
            id="auth-password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className={inputClass}
          />
        </div>

        {mode === 'register' ? (
          <div>
            <FieldLabel htmlFor="auth-confirm-password">
              Confirm Password
            </FieldLabel>
            <input
              id="auth-confirm-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className={inputClass}
            />
          </div>
        ) : null}

        <div className="pt-2">
          <PrimaryButton
            type="submit"
            loading={loading}
            disabled={googleLoading}
            className="w-full py-2.5"
          >
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
