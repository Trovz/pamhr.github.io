import { Card } from '../ui/card';

export default function DashboardStatCard({ label, value, hint }) {
  return (
    <Card className="min-w-0 overflow-hidden rounded-md border-line bg-card px-5 py-4 shadow-card">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-1 text-2xl font-bold tracking-tight">{value}</div>
      <div className="mt-1 text-xs text-muted">{hint}</div>
    </Card>
  );
}
