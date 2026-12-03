import { useState } from 'react';
import { setSessionToken } from '../data/session';
import { Button } from '../shared/ui/Button';

/**
 * Login still happens in v1 (same domain → same token in storage). For local development you can paste a
 * session token from v1 here.
 */
export function SignInHint() {
  const [token, setToken] = useState('');
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow p-6 w-full max-w-md space-y-3">
        <h1 className="font-bold text-lg">Please sign in</h1>
        <p className="text-sm text-stone-600">
          Sign in on the main DirectStay app first (<a className="underline" href="/admin">/admin</a>), then reopen this page.
        </p>
        <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Developer: paste a session token" className="w-full border rounded-lg px-3 py-2 text-sm" />
        <Button disabled={!token.trim()} onClick={() => { setSessionToken(token.trim()); location.reload(); }}>
          Use token
        </Button>
      </div>
    </div>
  );
}
