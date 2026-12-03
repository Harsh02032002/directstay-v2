// The v1 app stores the login token under these keys; v2 reads the same ones so a v1 login works here too.
const KEYS = ['pms_session_token', 'pms_auth_token'];

export function getSessionToken(): string {
  for (const store of [sessionStorage, localStorage]) {
    for (const k of KEYS) {
      const v = store.getItem(k);
      if (v) return v;
    }
  }
  return '';
}

export function setSessionToken(token: string) {
  localStorage.setItem('pms_session_token', token);
}

export function getHotelId(): string {
  return sessionStorage.getItem('pms_hotel_id') || localStorage.getItem('pms_hotel_id') || '';
}
