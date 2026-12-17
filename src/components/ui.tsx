import React from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 border-b border-[#E5DFD3] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-semibold tracking-[0.14em] text-[#115E59] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[1.75rem]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#57534E]">
          {subtitle}
        </p>
      </div>
      {action ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">{action}</div>
      ) : null}
    </div>
  );
}

export function Panel({
  children,
  className = '',
  tone = 'paper',
}: {
  children: React.ReactNode;
  className?: string;
  tone?: 'paper' | 'sand' | 'ivory';
}) {
  const bg =
    tone === 'sand'
      ? 'bg-[#F3EFE8]'
      : tone === 'ivory'
        ? 'bg-[#FAF8F5]'
        : 'bg-white';
  return (
    <section
      className={`rounded-lg border border-[#E5DFD3] ${bg} p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export function PrimaryButton({
  children,
  loading = false,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#115E59] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#0D4A46] disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function AccentButton({
  children,
  loading = false,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#C2591C] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#A64812] disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-[#D4CCB8] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors duration-150 hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {children}
    </button>
  );
}

export function DangerButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-red-200 bg-red-50/80 px-3 py-1.5 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-100 disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-semibold tracking-wide text-[#57534E]"
    >
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-md border border-[#D4CCB8] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] transition-colors focus:border-[#115E59] focus:outline-none';

export function StatusBanner({
  type,
  message,
  onDismiss,
}: {
  type: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}) {
  if (!message) return null;

  const styles =
    type === 'error'
      ? 'border-red-200 bg-red-50 text-red-900'
      : type === 'success'
        ? 'border-[#B8DCD4] bg-[#EEF6F4] text-[#0F4C48]'
        : 'border-[#E5DFD3] bg-[#F3EFE8] text-[#1C1917]';

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`mb-4 flex items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 text-sm ${styles}`}
    >
      <div className="flex items-start gap-2.5">
        {type === 'error' ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
        ) : type === 'success' ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#115E59]" />
        ) : (
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#115E59]" />
        )}
        <span>{message}</span>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 opacity-70 hover:opacity-100"
          aria-label="Dismiss message"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-[#D4CCB8] bg-[#FAF8F5] px-6 py-10 text-center">
      <h3 className="font-display text-base font-semibold text-[#1C1917]">
        {title}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#57534E]">
        {description}
      </p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function LoadingRows({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-14 animate-pulse rounded-md border border-[#E5DFD3] bg-[#F3EFE8]"
        />
      ))}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#D4CCB8] bg-[#FAF8F5] p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#E5DFD3] pb-3">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#57534E] hover:bg-[#EDE8DF] hover:text-[#1C1917]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function AuthGateCard({
  featureName,
  onOpenAuth,
}: {
  featureName: string;
  onOpenAuth: () => void;
}) {
  return (
    <Panel className="mx-auto max-w-lg py-10 text-center">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-[#115E59] uppercase">
        Account Workspace
      </p>
      <h2 className="mt-2 font-display text-xl font-semibold text-[#1C1917]">
        Sign in to access {featureName}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
        Your progress and records in {featureName} are persisted to your
        PostgreSQL workspace across devices and browser refreshes.
      </p>
      <div className="mt-5 flex justify-center">
        <PrimaryButton type="button" onClick={onOpenAuth}>
          Sign in or Create Account
        </PrimaryButton>
      </div>
    </Panel>
  );
}
