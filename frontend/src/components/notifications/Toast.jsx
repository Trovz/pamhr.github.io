import { CheckCircle, CircleAlert } from 'lucide-react';
import { Alert } from '../ui/alert';

export default function NotificationToast({ title, message, role = 'success' }) {
  const isSuccess = role === 'success';
  const Icon = isSuccess ? CheckCircle : CircleAlert;

  return (
    <Alert
      role={isSuccess ? 'status' : 'alert'}
      className={`toast-card flex items-start gap-3 rounded border-l-4 p-4 toast-${role}`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <b>{title}</b>
        {message && <span className="toast-message mt-1 block text-sm">{message}</span>}
      </div>
    </Alert>
  );
}
