import { Outlet } from 'react-router-dom';
import { useLiveSync } from '../data/liveSync';
import { getSessionToken } from '../data/session';
import { Sidebar } from './Sidebar';
import { SignInHint } from './SignInHint';

export function Layout() {
  const live = useLiveSync();
  if (!getSessionToken()) return <SignInHint />;
  return (
    <div className="flex">
      <Sidebar live={live} />
      <main className="flex-1 p-6 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
