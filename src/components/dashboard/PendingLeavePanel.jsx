import DashboardPanel from './Panel';
import DashboardTable from './Table';

export default function PendingLeavePanel({ leaves, onViewAll, onReview }) {
  const action = (
    <button
      className="rounded px-2.5 py-1 text-xs font-semibold text-brand hover:bg-interactive-hover hover:text-interactive-hover-text"
      onClick={onViewAll}
      type="button"
    >
      View all
    </button>
  );

  const rows = leaves.slice(0, 6).map(leave => ({
    id: leave.id,
    cells: [
      <span className="whitespace-nowrap">{leave.employeeName}</span>,
      <span className="whitespace-nowrap">{leave.dateRange}</span>,
      <span className="whitespace-nowrap">{leave.leaveType}</span>,
      leave.days,
      <button
        className="rounded border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink hover:border-brand hover:bg-interactive-hover hover:text-interactive-hover-text"
        aria-label={`Review leave request for ${leave.employeeName}`}
        key="review"
        onClick={() => onReview(leave.id)}
        type="button"
      >
        Review
      </button>,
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
