import { CalendarCheck, Clock, FolderOpen, Scroll } from '@phosphor-icons/react';

export default function DashboardPanel({ title, action, children }) {
  const icons = {
    'Attendance this period': Clock,
    'Recent activity': Scroll,
    'Pending leave requests': CalendarCheck,
    '201 File Documents': FolderOpen,
  };
  const Icon = icons[title];

  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-md border border-line bg-card shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="inline-flex items-center gap-2 text-sm font-bold">
          {Icon && <Icon aria-hidden="true" className="h-4 w-4 text-brand" />}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
