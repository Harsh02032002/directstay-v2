export const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const ddmmyyyy = (iso?: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('-') : '');
