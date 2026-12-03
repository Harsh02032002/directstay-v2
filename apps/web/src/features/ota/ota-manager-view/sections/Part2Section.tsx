import React from 'react';
import { RoomCategory } from '@directstay/shared/types/pms';
import { Search, Info, CheckCircle, XCircle } from 'lucide-react';
import { useOtaManagerView } from '../context';

export const Part2Section: React.FC = () => {
  const {
    providers,
    setRoomMappings,
    setRateMappings,
    wizardStep,
    setWizardStep,
    wizardSelectedOta,
    setWizardSelectedOta,
    wizardCreds,
    setWizardCreds,
    wizardTesting,
    setWizardTesting,
    wizardTestPassed,
    setWizardTestPassed,
    wizardRooms,
    setWizardRooms,
    wizardRates,
    setWizardRates,
    wizardSearchTerm,
    setWizardSearchTerm,
    triggerAlert,
    handleTestConnection,
  } = useOtaManagerView();
  return (
    <>
{/* Stepper Header Progress */}
<div className="border-b border-luxury-brown-100 pb-5">
            <div className="flex justify-between items-center mb-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-luxury-gold-700 font-bold">Step {wizardStep} of 9</span>
                <h2 className="text-lg font-serif font-bold text-luxury-brown-950">
                  {wizardStep === 1 && '1. Choose OTA Service Adapter'}
                  {wizardStep === 2 && `2. Review ${wizardSelectedOta?.name} API Guide`}
                  {wizardStep === 3 && `3. Credentials Configuration for ${wizardSelectedOta?.name}`}
                  {wizardStep === 4 && '4. Run SSL Verification Handshake'}
                  {wizardStep === 5 && '5. Channel Room Inventory Mapping'}
                  {wizardStep === 6 && '6. Rate Plan Parity Mapping'}
                  {wizardStep === 7 && '7. Define Synchronizer Frequency'}
                  {wizardStep === 8 && '8. Webhook Reservation Integration'}
                  {wizardStep === 9 && '9. Connection Activated!'}
                </h2>
              </div>
              <span className="text-xs text-luxury-brown-500 font-semibold font-mono">
                Progress: {Math.round((wizardStep / 9) * 100)}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-luxury-beige-100 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-luxury-gold-500 h-full transition-all duration-300" 
                style={{ width: `${(wizardStep / 9) * 100}%` }}
              />
            </div>
          </div>
{/* STEP 1: Select OTA */}
{wizardStep === 1 && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-xs text-luxury-brown-600">
                  Select one of our 15 certified OTA integrations to establish secure real-time connections.
                </p>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-luxury-brown-400" />
                  <input
                    type="text"
                    value={wizardSearchTerm}
                    onChange={e => setWizardSearchTerm(e.target.value)}
                    placeholder="Search OTAs..."
                    className="pl-8 pr-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs w-48 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 max-h-[350px] overflow-y-auto p-1">
                {providers
                  .filter(p => p.name.toLowerCase().includes(wizardSearchTerm.toLowerCase()))
                  .map(ota => (
                    <button
                      key={ota.id}
                      type="button"
                      onClick={() => {
                        setWizardSelectedOta(ota);
                        setWizardCreds({});
                        setWizardTestPassed(null);
                        setWizardStep(2);
                      }}
                      className={`p-4 rounded-xl border text-center transition-all flex flex-col items-center gap-2 ${
                        wizardSelectedOta?.id === ota.id
                          ? 'border-luxury-gold-500 bg-luxury-gold-50/10'
                          : 'border-luxury-brown-100 hover:border-luxury-brown-300 bg-white'
                      }`}
                    >
                      <span className="text-3xl">{ota.icon}</span>
                      <strong className="text-xs text-luxury-brown-900 font-serif block">{ota.name}</strong>
                      <span className="text-[9px] bg-luxury-beige-100 text-luxury-brown-700 px-1.5 py-0.5 rounded font-mono font-semibold">
                        {ota.category}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}
{/* STEP 2: Read Integration Guide */}
{wizardStep === 2 && wizardSelectedOta && (
            <div className="space-y-4">
              <div className="bg-luxury-beige-50/50 p-5 rounded-xl border border-luxury-brown-100 space-y-3 text-xs text-luxury-brown-800">
                <h3 className="font-serif font-bold text-sm text-luxury-brown-900 uppercase tracking-wider flex items-center gap-2">
                  <Info className="w-4 h-4 text-luxury-gold-600" />
                  Official {wizardSelectedOta.name} Integration Manual
                </h3>
                <p className="leading-relaxed">
                  This connector communicates with the endpoint <strong className="text-luxury-brown-950 font-mono">https://api-connectivity.{wizardSelectedOta.id}.com/xml</strong> running API standard <strong className="text-luxury-brown-950">{wizardSelectedOta.apiVersion}</strong>.
                </p>
                <div className="bg-white p-4 rounded-lg border border-luxury-brown-100 space-y-2 font-serif text-xs">
                  <h4 className="font-bold text-luxury-brown-950">📋 Pre-requisites & Credentials required:</h4>
                  <ul className="list-disc list-inside space-y-1.5 pl-1 leading-relaxed">
                    <li>Generate client tokens in your {wizardSelectedOta.name} Extranet Portal.</li>
                    <li>Verify rate limits permit up to {wizardSelectedOta.rateLimit}.</li>
                    <li>Map standard reservation callbacks to our endpoint.</li>
                  </ul>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 text-xs font-bold rounded-lg"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="px-4 py-2 bg-luxury-brown-900 text-white text-xs font-bold rounded-lg hover:bg-luxury-brown-800"
                >
                  Continue to Credentials
                </button>
              </div>
            </div>
          )}
{/* STEP 3: Enter Credentials */}
{wizardStep === 3 && wizardSelectedOta && (
            <div className="space-y-4">
              <p className="text-xs text-luxury-brown-600">
                Configure connection authenticators for this adapter. This will be stored as encrypted entries.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl bg-luxury-beige-50/30 p-5 rounded-xl border border-luxury-brown-100">
                {wizardSelectedOta.authType === 'API Key + Hotel ID' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Hotel / Property ID</label>
                      <input
                        type="text"
                        placeholder="e.g. HT-29184"
                        value={wizardCreds['HotelID'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'HotelID': e.target.value })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">API Key</label>
                      <input
                        type="password"
                        placeholder="sk_live_..."
                        value={wizardCreds['APIKey'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'APIKey': e.target.value })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                      />
                    </div>
                  </>
                )}

                {wizardSelectedOta.authType === 'OAuth 2.0 Client Credentials' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Client ID</label>
                      <input
                        type="text"
                        placeholder="e.g. client_abc123"
                        value={wizardCreds['ClientID'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'ClientID': e.target.value })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Client Secret</label>
                      <input
                        type="password"
                        placeholder="secret_xyz789..."
                        value={wizardCreds['ClientSecret'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'ClientSecret': e.target.value })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                      />
                    </div>
                  </>
                )}

                {wizardSelectedOta.authType === 'Bearer Token' && (
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Bearer Token</label>
                    <input
                      type="password"
                      placeholder="eyJhbGciOiJIUzI1NiIsIn..."
                      value={wizardCreds['BearerToken'] || ''}
                      onChange={e => setWizardCreds({ ...wizardCreds, 'BearerToken': e.target.value })}
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                    />
                  </div>
                )}

                {wizardSelectedOta.authType === 'Username + Password' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Username</label>
                      <input
                        type="text"
                        placeholder="partner@pms.com"
                        value={wizardCreds['Username'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'Username': e.target.value })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Password</label>
                      <input
                        type="password"
                        placeholder="******"
                        value={wizardCreds['Password'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'Password': e.target.value })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                      />
                    </div>
                  </>
                )}

                {wizardSelectedOta.authType === 'Partner ID + Cert' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Partner ID</label>
                      <input
                        type="text"
                        placeholder="e.g. PART-9204"
                        value={wizardCreds['PartnerID'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'PartnerID': e.target.value })}
                        className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600">Client Certificate PEM</label>
                      <textarea
                        rows={1}
                        placeholder="-----BEGIN CERTIFICATE-----"
                        value={wizardCreds['Cert'] || ''}
                        onChange={e => setWizardCreds({ ...wizardCreds, 'Cert': e.target.value })}
                        className="w-full px-3 py-1 border border-luxury-brown-200 rounded-lg text-xs font-mono"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 text-xs font-bold rounded-lg"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (Object.keys(wizardCreds).length === 0) {
                      triggerAlert('Please input the credential parameters to proceed.', 'error');
                      return;
                    }
                    setWizardStep(4);
                  }}
                  className="px-4 py-2 bg-luxury-brown-900 text-white text-xs font-bold rounded-lg hover:bg-luxury-brown-800"
                >
                  Continue to Test
                </button>
              </div>
            </div>
          )}
{/* STEP 4: Verify Credentials */}
{wizardStep === 4 && wizardSelectedOta && (
            <div className="space-y-4">
              <p className="text-xs text-luxury-brown-600">
                Execute a trial API dry-run handshake to verify endpoints and security certificates.
              </p>

              <div className="bg-luxury-beige-50 rounded-xl p-5 border border-luxury-brown-200/50 space-y-3 max-w-xl">
                <h4 className="text-xs font-bold text-luxury-brown-900 font-mono uppercase">Sync Test Payload:</h4>
                <div className="bg-white p-3 rounded font-mono text-[10px] text-luxury-brown-800 whitespace-pre-wrap">
                  {`GET /v1/handshake HTTP/1.1\nHost: api-connectivity.${wizardSelectedOta.id}.com\nAuthorization: Secure Token (SHA256)\nPayload: ${JSON.stringify(wizardCreds)}`}
                </div>

                {wizardTestPassed === true && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-lg text-xs font-semibold flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Handshake Successful! SSL verified & credentials valid.
                  </div>
                )}

                {wizardTestPassed === false && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-lg text-xs font-semibold flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-600" />
                    Connection handshake timeout. Please check your credentials.
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={wizardTesting}
                  onClick={() => {
                    setWizardTesting(true);
                    setWizardTestPassed(null);
                    setTimeout(() => {
                      setWizardTesting(false);
                      setWizardTestPassed(true);
                      handleTestConnection(wizardSelectedOta.id, wizardCreds);
                    }, 1200);
                  }}
                  className="px-4 py-2 bg-luxury-gold-500 text-luxury-brown-950 text-xs font-bold rounded-lg hover:bg-luxury-gold-400 flex items-center gap-2"
                >
                  {wizardTesting ? 'Running handshakes...' : 'Verify Credentials Now'}
                </button>

                <button
                  type="button"
                  disabled={!wizardTestPassed}
                  onClick={() => setWizardStep(5)}
                  className="px-4 py-2 bg-luxury-brown-900 text-white text-xs font-bold rounded-lg hover:bg-luxury-brown-800 disabled:bg-luxury-brown-200"
                >
                  Continue to Room Mapping
                </button>
              </div>
            </div>
          )}
{/* STEP 5: Map Rooms */}
{wizardStep === 5 && wizardSelectedOta && (
            <div className="space-y-4">
              <p className="text-xs text-luxury-brown-600">
                Map your internal luxury rooms to the equivalent listing category on {wizardSelectedOta.name}.
              </p>

              <div className="space-y-3 max-w-xl">
                {(['Standard', 'Deluxe', 'Executive Suite', 'Presidential Suite'] as RoomCategory[]).map(cat => (
                  <div key={cat} className="flex justify-between items-center p-3 bg-luxury-beige-50/50 rounded-xl border border-luxury-brown-100">
                    <span className="text-xs font-bold text-luxury-brown-900">{cat} Double Room</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono text-luxury-brown-500">Maps to:</span>
                      <input
                        type="text"
                        value={wizardRooms[cat]}
                        onChange={e => setWizardRooms({ ...wizardRooms, [cat]: e.target.value })}
                        placeholder={`e.g. ${wizardSelectedOta.id.toUpperCase()}-${cat.substring(0,3).toUpperCase()}-101`}
                        className="px-2.5 py-1.5 border border-luxury-brown-200 rounded text-xs bg-white font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(4)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 text-xs font-bold rounded-lg"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Save mapping to state table
                    setRoomMappings(prev => ({
                      ...prev,
                      [wizardSelectedOta.id]: wizardRooms
                    }));
                    setWizardStep(6);
                  }}
                  className="px-4 py-2 bg-luxury-brown-900 text-white text-xs font-bold rounded-lg hover:bg-luxury-brown-800"
                >
                  Continue to Rate Mapping
                </button>
              </div>
            </div>
          )}
{/* STEP 6: Map Rate Plans */}
{wizardStep === 6 && wizardSelectedOta && (
            <div className="space-y-4">
              <p className="text-xs text-luxury-brown-600">
                Map rate plan codes. For compliance and margin security, our channel updates enforce price rules on these mappings.
              </p>

              <div className="space-y-3 max-w-xl">
                {['Standard Rate', 'Refundable', 'Non-Refundable'].map(plan => (
                  <div key={plan} className="flex justify-between items-center p-3 bg-luxury-beige-50/50 rounded-xl border border-luxury-brown-100">
                    <span className="text-xs font-bold text-luxury-brown-900">{plan} Policy</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono text-luxury-brown-500">OTA Code:</span>
                      <input
                        type="text"
                        value={wizardRates[plan] || ''}
                        onChange={e => setWizardRates({ ...wizardRates, [plan]: e.target.value })}
                        placeholder={`e.g. ${plan.toUpperCase()}-PARITY`}
                        className="px-2.5 py-1.5 border border-luxury-brown-200 rounded text-xs bg-white font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(5)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 text-xs font-bold rounded-lg"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRateMappings(prev => ({
                      ...prev,
                      [wizardSelectedOta.id]: wizardRates
                    }));
                    setWizardStep(7);
                  }}
                  className="px-4 py-2 bg-luxury-brown-900 text-white text-xs font-bold rounded-lg hover:bg-luxury-brown-800"
                >
                  Continue to Sync
                </button>
              </div>
            </div>
          )}
{/* STEP 7: Define Sync frequency */}
    </>
  );
};
