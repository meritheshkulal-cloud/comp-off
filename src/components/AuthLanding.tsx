import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { signInWithGoogle } from '@/src/lib/firebase';

export function AuthLanding() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Sign-in did not complete. Please allow the popup and try again.');
      }
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/80 via-white to-sky-50/40 text-slate-900 flex flex-col">
      <header className="w-full max-w-4xl mx-auto px-6 py-6 flex items-center justify-between">
        <span className="text-lg font-semibold tracking-tight text-sky-900 whitespace-nowrap shrink-0">
          TimeBank
        </span>
        <button
          type="button"
          onClick={handleSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10 sm:py-16 flex flex-col items-center justify-center text-center">
        <h1
          className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.15] max-w-2xl"
          style={{ textWrap: 'balance' }}
        >
          Add extra work. Deduct leave. Track every date on one page.
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-lg">
          Save 30 min, 60 min, or any extra work you do. When you take leave later, TimeBank deducts it and shows the exact overtime dates that covered it.
        </p>

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{signingIn ? 'Connecting...' : 'Continue with Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500">
            Saves all your data privately across devices
          </span>
        </div>

        {error && (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        {/* Simple white & sky blue static example */}
        <div className="mt-12 w-full max-w-xl bg-white border border-sky-200/80 rounded-xl p-5 sm:p-6 text-left">
          <div className="flex items-center justify-between pb-3 border-b border-sky-100 text-xs">
            <span className="font-semibold text-sky-900">Example</span>
            <span className="text-slate-400">One-page ledger</span>
          </div>

          <div className="divide-y divide-sky-50 text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900">Overtime worked</p>
                <p className="text-xs text-slate-500">Dec 4 · 30m · Dec 7 · 1h</p>
              </div>
              <span className="font-mono font-semibold text-sky-600 tabular-nums whitespace-nowrap">
                +1h 30m
              </span>
            </div>

            <div className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900">Leave taken</p>
                <p className="text-xs text-slate-500">Dec 18 · Personal holiday</p>
                <p className="mt-1 text-xs text-sky-700 font-mono tabular-nums">
                  From OT: Dec 4 (30m) · Dec 7 (1h)
                </p>
              </div>
              <span className="font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                -1h 30m
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
