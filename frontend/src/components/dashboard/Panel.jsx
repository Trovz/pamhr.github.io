import { CalendarCheck, Clock, FolderOpen, ScrollText, Users } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '../ui/card';

export default function DashboardPanel({ title, action, children }) {
  const icons = {
    'Attendance this period': Clock,
    'Recent activity': ScrollText,
    'Pending leave requests': CalendarCheck,
    '201 File Documents': FolderOpen,
    'Workforce by Status': Users,
  };
  const Icon = icons[title];

  return (
    <Card className="flex min-w-0 flex-col overflow-hidden rounded-md border-line bg-card shadow-card">
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 border-b border-line px-5 py-4">
        <CardTitle className="inline-flex items-center gap-2 text-sm font-bold">
          {Icon && <Icon aria-hidden="true" className="h-4 w-4 text-brand" />}
          {title}
        </CardTitle>
        {action}
      </CardHeader>
      {children}
    </Card>
  );
}
