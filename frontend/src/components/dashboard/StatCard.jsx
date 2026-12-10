import { CalendarCheck, Clock3, TrendingUp, Users } from 'lucide-react';
import { Card } from '../ui/card';

const statVisuals = [
  { match: label => label === 'Active employees', icon: Users, color: 'bg-blue-100 text-blue-700' },
  { match: label => label === 'Pending leave requests', icon: CalendarCheck, color: 'bg-amber-100 text-amber-700' },
  { match: label => label.startsWith('DTR for '), icon: Clock3, color: 'bg-emerald-100 text-emerald-700' },
  { match: label => label.startsWith('Payroll for '), icon: TrendingUp, color: 'bg-slate-100 text-slate-600' },
];

export default function DashboardStatCard({ label, value, hint }) {
  const visual = statVisuals.find(item => item.match(label));
  const Icon = visual?.icon;

  return (
    <Card className="min-w-0 overflow-hidden rounded-md border-line bg-card px-5 py-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted">{label}</div>
          <div className="mt-1 text-2xl font-bold tracking-tight">{value}</div>
        </div>
        {Icon && (
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${visual.color}`}>
            <Icon aria-hidden="true" className="h-5 w-5" />
          </span>
        )}
      </div>
      <div className="mt-1 text-xs text-muted">{hint}</div>
    </Card>
  );
}
