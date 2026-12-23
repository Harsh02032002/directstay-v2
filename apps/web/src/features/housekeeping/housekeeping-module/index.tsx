import React from 'react';
import type { HousekeepingModuleProps } from './shared';
import { HousekeepingModuleProvider } from './context';
import { useHousekeepingState } from './hooks/useHousekeepingState';
import { useHousekeepingData } from './hooks/useHousekeepingData';
import { Part1Section } from './sections/Part1Section';
import { Part6Section } from './sections/Part6Section';
import { Part7Section } from './sections/Part7Section';
import { RoomSection } from './sections/RoomSection';
import { AssignModal } from './sections/AssignModal';
import { LinenLaundryDesk } from './sections/LinenLaundryDesk';
import { LinenStockDesk } from './sections/LinenStockDesk';
import { isLinenBatch } from '@directstay/shared/laundry/linenStock';

export * from './shared';

export const HousekeepingModule: React.FC<HousekeepingModuleProps> = (props) => {
  // Hooks run in order; handlers that call functions created by a later hook read them from this live object.
  const liveRef = React.useRef<any>({});
  const s1 = useHousekeepingState(props);
  const m1 = { ...s1 };
  const s2 = useHousekeepingData({ ...m1, __live: liveRef.current });
  const m2 = { ...m1, ...s2 };
  // Laundry tab has two desks: guest laundry (room bill) and hotel linen sent to a vendor.
  const [laundryMode, setLaundryMode] = React.useState<'linen' | 'guest'>('linen');
  const onLaundryTab = m2.normalizedSub === 'laundry';
  const showLinen = onLaundryTab && laundryMode === 'linen' && !!props.onSaveLinenOrders;
  const ctx = showLinen ? { ...m2, normalizedSub: 'laundry_linen' } : m2;
  const legacyLinen = (props.linenOrders || []).filter((o) => o.orderType === 'Hotel Linen Laundry' && !isLinenBatch(o));
  Object.assign(liveRef.current, ctx);

  return (
    <HousekeepingModuleProvider value={ctx}>
      <div className="space-y-4">
        <Part1Section />
        <Part6Section />
        {onLaundryTab && props.onSaveLinenOrders && (
          <div className="flex flex-wrap items-center gap-2 text-xs" id="laundry-mode-switch">
            {([
              ['linen', 'Hotel Linen Laundry'],
              ['guest', 'Guest Laundry (Room Bill)'],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setLaundryMode(k)}
                className={`px-3.5 py-2 rounded-xl font-bold border ${laundryMode === k ? 'bg-slate-900 text-amber-400 border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {showLinen && props.linenDesk && <LinenStockDesk {...props.linenDesk} />}
        {showLinen && (!props.linenDesk || legacyLinen.length > 0) && (
          <details className="bg-white rounded-2xl border border-slate-200/80 p-3" open={!props.linenDesk}>
            {props.linenDesk && (
              <summary className="text-xs font-bold text-slate-700 cursor-pointer">
                Earlier linen batches (recorded before stock tracking): {legacyLinen.length}
              </summary>
            )}
            <div className="mt-3">
              <LinenLaundryDesk
                orders={props.linenDesk ? (props.linenOrders || []).filter((o) => !isLinenBatch(o)) : props.linenOrders || []}
                onSave={(next) => props.onSaveLinenOrders!([...next, ...(props.linenOrders || []).filter(isLinenBatch)])}
                handledBy={props.loggedInUser}
                onAudit={props.onLinenAudit}
                allowNew={!props.linenDesk}
              />
            </div>
          </details>
        )}
        <Part7Section />
        <RoomSection />
        <AssignModal />
      </div>
    </HousekeepingModuleProvider>
  );
};
