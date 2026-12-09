import DashboardPanel from './Panel';
import DashboardTable from './Table';
import { Button } from '../ui/button';

export default function RecentActivityPanel({ activities, onViewAll }) {
  const action = (
    <Button
      variant="ghost"
      size="sm"
      onClick={onViewAll}
      type="button"
    >
      Audit Log
    </Button>
  );

  const rows = activities.slice(0, 6).map(activity => ({
    id: activity.id,
    cells: [activity.user, activity.action, activity.table, activity.time],
  }));

  return (
    <DashboardPanel action={action} title="Recent activity">
      <DashboardTable
        emptyMessage="Activity appears here as you add, approve or remove records."
        headers={['User', 'Action', 'Record', 'Time']}
        rows={rows}
      />
    </DashboardPanel>
  );
}
