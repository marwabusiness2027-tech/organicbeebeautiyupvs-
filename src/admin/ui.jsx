import { X } from 'lucide-react';

export const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

export function Field({ label, children, hint, wide }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-wine/60">{hint}</p>}
    </div>
  );
}

export function Check({ label, checked, onChange }) {
  return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-start overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="card mx-auto my-6 w-full max-w-3xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-cream" aria-label="إغلاق"><X /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Notice = ({ type = 'error', children }) => children ? (
  <p role="alert" className={`rounded-xl p-3 text-sm ${type === 'error' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>{children}</p>
) : null;
