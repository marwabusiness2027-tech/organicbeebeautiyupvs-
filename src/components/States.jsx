import { AlertTriangle, Loader2 } from 'lucide-react';

export const Loading = ({ text = 'جاري التحميل…' }) => (
  <div className="flex min-h-[40vh] items-center justify-center gap-2 text-wine" role="status">
    <Loader2 className="h-5 w-5 animate-spin" /> {text}
  </div>
);
export const ErrorBox = ({ message, onRetry }) => (
  <div className="mx-auto my-10 max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center" role="alert">
    <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-red-600" />
    <p className="mb-3 text-sm text-red-800">{message || 'حدث خطأ غير متوقع'}</p>
    {onRetry && <button className="btn-outline" onClick={onRetry}>إعادة المحاولة</button>}
  </div>
);
export const Empty = ({ title, children }) => (
  <div className="mx-auto my-10 max-w-md rounded-2xl bg-cream/60 p-8 text-center">
    <p className="mb-2 font-bold">{title}</p>
    <div className="text-sm text-wine/80">{children}</div>
  </div>
);
