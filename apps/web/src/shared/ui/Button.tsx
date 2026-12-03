import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'danger';
const styles: Record<Variant, string> = {
  primary: 'bg-amber-600 hover:bg-amber-700 text-white',
  secondary: 'bg-white hover:bg-stone-100 text-stone-800 border border-stone-300',
  danger: 'bg-rose-600 hover:bg-rose-700 text-white',
};

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`px-3 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer ${styles[variant]} ${className}`}
    />
  );
}
