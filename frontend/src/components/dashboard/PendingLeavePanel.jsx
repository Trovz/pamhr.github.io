import DashboardPanel from './Panel';
import DashboardTable from './Table';
import EmployeeIdentity from '../EmployeeIdentity';
import { Button } from '../ui/button';

export default function PendingLeavePanel({ leaves, onViewAll, onReview }) {
  const action = (
    <Button
      variant="ghost"
      size="sm"
      onClick={onViewAll}
      type="button"
    >
      View All
    </Button>
  );

  const rows = leaves.slice(0, 6).map(leave => ({
    id: leave.id,
    cells: [
      <EmployeeIdentity employee={leave.employee} />,
      <span className="whitespace-nowrap">{leave.dateRange}</span>,
      <span className="whitespace-nowrap">{leave.leaveType}</span>,
      leave.days,
      <Button
        variant="outline"
        size="sm"
        aria-label={`Review leave request for ${leave.employeeName}`}
        key="review"
        onClick={() => onReview(leave.id)}
        type="button"
      >
        Review
      </Button>,
    ],
  }));

  return (
    <DashboardPanel action={action} title="Pending leave requests">
      <DashboardTable
        emptyMessage="No pending requests."
        headers={['Employee', 'Dates', 'Leave type', 'Days', 'Action']}
        rows={rows}
      />
    </DashboardPanel>
  );
}
