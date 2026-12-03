import React from 'react';
import { useOtaManagerView } from '../context';

export const Part3Section: React.FC = () => {
  const {
    selectedHotelId,
    onAddAuditLog,
    setActiveTab,
    setProviders,
    syncFrequencies,
    setSyncFrequencies,
    setCredentials,
    wizardStep,
    setWizardStep,
    wizardSelectedOta,
    setWizardSelectedOta,
    wizardCreds,
    wizardSyncFreq,
    setWizardSyncFreq,
    wizardSyncInventory,
    setWizardSyncInventory,
    wizardSyncReservations,
    setWizardSyncReservations,
    triggerAlert,
    triggerAllSync,
  } = useOtaManagerView();
  return (
    <>
{wizardStep === 7 && wizardSelectedOta && (
            <div className="space-y-4">
              <p className="text-xs text-luxury-brown-600">
                Define the background polling interval. Direct API channels support instant reservation webhooks.
              </p>

              <div className="bg-luxury-beige-50/30 p-5 rounded-xl border border-luxury-brown-100 space-y-4 max-w-md">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Poller Frequency</label>
                  <select
                    value={wizardSyncFreq}
                    onChange={e => setWizardSyncFreq(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs bg-white"
                  >
                    <option value="Every 5 Minutes">Every 5 Minutes (Real-Time Push)</option>
                    <option value="Every 15 Minutes">Every 15 Minutes</option>
                    <option value="Hourly">Hourly Update</option>
                    <option value="Daily">Daily Update</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="invSync"
                      checked={wizardSyncInventory}
                      onChange={e => setWizardSyncInventory(e.target.checked)}
                      className="rounded text-luxury-gold-500 focus:ring-luxury-gold-500"
                    />
                    <label htmlFor="invSync" className="text-xs text-luxury-brown-800 font-medium">Enable automatic inventory updates</label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(6)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 text-xs font-bold rounded-lg"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSyncFrequencies(prev => ({
                      ...prev,
                      [wizardSelectedOta.id]: wizardSyncFreq
                    }));
                    setWizardStep(8);
                  }}
                  className="px-4 py-2 bg-luxury-brown-900 text-white text-xs font-bold rounded-lg hover:bg-luxury-brown-800"
                >
                  Continue to Webhooks
                </button>
              </div>
            </div>
          )}
{/* STEP 8: Webhook Reservation Integration */}
{wizardStep === 8 && wizardSelectedOta && (
            <div className="space-y-4">
              <p className="text-xs text-luxury-brown-600">
                Connect the listener hook. This allows {wizardSelectedOta.name} to fire secure webhooks instantly into your PMS on new guest check-ins.
              </p>

              <div className="bg-luxury-beige-50 rounded-xl p-5 border border-luxury-brown-100 max-w-xl space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-luxury-brown-700 font-medium">Auto-Generated Webhook URL:</span>
                  <span className="text-[10px] text-emerald-700 font-mono font-bold bg-emerald-50 px-1.5 py-0.5 rounded">SSL Secure</span>
                </div>
                <div className="p-3 bg-white border border-luxury-brown-200 rounded-lg flex justify-between items-center font-mono text-[11px] text-luxury-brown-900">
                  <span>https://api.gp-pms.io/v1/ota/{wizardSelectedOta.id}/webhook</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(`https://api.gp-pms.io/v1/ota/${wizardSelectedOta.id}/webhook`);
                      triggerAlert('Webhook URL copied to clipboard!', 'success');
                    }}
                    className="text-luxury-gold-700 hover:text-luxury-gold-800 font-bold text-xs"
                  >
                    Copy
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="resSync"
                    checked={wizardSyncReservations}
                    onChange={e => setWizardSyncReservations(e.target.checked)}
                    className="rounded text-luxury-gold-500 focus:ring-luxury-gold-500"
                  />
                  <label htmlFor="resSync" className="text-xs text-luxury-brown-800 font-medium">
                    Instantly accept reservations via background webhook listener
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(7)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 text-xs font-bold rounded-lg"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Update state to Simulated (Sandbox)
                    setProviders(prev => prev.map(p => {
                      if (p.id === wizardSelectedOta.id) {
                        return { ...p, status: 'Simulated (Sandbox)' };
                      }
                      return p;
                    }));

                    // Add credentials to state
                    setCredentials(prev => ({
                      ...prev,
                      [wizardSelectedOta.id]: wizardCreds
                    }));

                    setWizardStep(9);
                    onAddAuditLog('OTA Sandbox Channel Configured', `Configured ${wizardSelectedOta.name} in Simulation/Sandbox Mode (${wizardSelectedOta.authType}). Poller: ${wizardSyncFreq}.`);
                  }}
                  className="px-4 py-2 bg-luxury-brown-900 text-white text-xs font-bold rounded-lg hover:bg-luxury-brown-800"
                >
                  Activate Sandbox Connector
                </button>
              </div>
            </div>
          )}
{/* STEP 9: Finish Success */}
{wizardStep === 9 && wizardSelectedOta && (
            <div className="text-center p-8 space-y-4 max-w-md mx-auto animate-fade-in">
              <span className="text-5xl block">🎉</span>
              <h3 className="font-serif font-bold text-xl text-luxury-brown-900">
                {wizardSelectedOta.name} Sandbox Connector Active!
              </h3>
              <p className="text-xs text-luxury-brown-600 leading-relaxed">
                {wizardSelectedOta.name} is now enabled in <strong>Simulation / Sandbox Mode</strong> for hotel <strong>{selectedHotelId}</strong>. Simulated rate pushes, cancellations, and test webhook reservations can now be exercised on a {syncFrequencies[wizardSelectedOta.id] || wizardSyncFreq} schedule.
              </p>

              <div className="pt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setWizardStep(1);
                    setWizardSelectedOta(null);
                  }}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-800 text-xs font-bold rounded-lg"
                >
                  Configure Another Sandbox Channel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('dashboard');
                    triggerAllSync();
                  }}
                  className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 text-xs font-bold rounded-lg hover:bg-luxury-gold-400"
                >
                  Go to Sandbox Controller Dashboard
                </button>
              </div>
            </div>
          )}
    </>
  );
};
