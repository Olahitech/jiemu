import { AlertTriangle, Check, Info, X } from 'lucide-react';
import { useUIStore } from '@/store/uiStore';
import { cn } from '@/lib/cn';

export function Toaster() {
  const toasts = useUIStore((state) => state.toasts);
  const dismissToast = useUIStore((state) => state.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="toaster" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = toast.tone === 'success' ? Check : toast.tone === 'error' ? AlertTriangle : Info;
        return (
          <div key={toast.id} className={cn('toast', `toast--${toast.tone}`)} role="status">
            <span className="toast__icon">
              <Icon size={16} />
            </span>
            <div className="toast__content">
              <p className="toast__title">{toast.title}</p>
              {toast.description ? <p className="toast__description">{toast.description}</p> : null}
            </div>
            <button
              type="button"
              className="toast__close"
              aria-label="关闭提示"
              onClick={() => dismissToast(toast.id)}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
