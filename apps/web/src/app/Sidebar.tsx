import { NavLink } from 'react-router-dom';
import { NAV } from './navigation';

export function Sidebar({ live }: { live: boolean }) {
  return (
    <aside className="w-60 shrink-0 bg-stone-900 text-stone-100 min-h-screen flex flex-col">
      <div className="px-5 py-4 font-bold text-lg">
        DirectStay <span className="text-amber-400 text-xs align-top">v2</span>
      </div>
      <nav className="flex-1 px-2 space-y-1">
        {NAV.map((item) =>
          item.migrated ? (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => `block px-3 py-2 rounded-lg text-sm ${isActive ? 'bg-amber-600 text-white' : 'hover:bg-stone-800'}`}
            >
              {item.label}
            </NavLink>
          ) : (
            <a key={item.path} href={`/admin${item.path}`} className="block px-3 py-2 rounded-lg text-sm text-stone-400 hover:bg-stone-800" title="Still in v1">
              {item.label} ↗
            </a>
          )
        )}
      </nav>
      <div className="px-5 py-3 text-xs text-stone-400">{live ? '● Live sync on' : '○ Live sync connecting…'}</div>
    </aside>
  );
}
