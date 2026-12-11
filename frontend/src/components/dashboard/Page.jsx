import AttendanceSummary from './AttendanceSummary';
import DashboardStatCard from './StatCard';
import PendingLeavePanel from './PendingLeavePanel';
import RecentActivityPanel from './RecentActivityPanel';
import WorkforceStatusPanel from './WorkforceStatusPanel';

export default function DashboardPage({
  userName,
  userRole,
  stats,
  attendanceCounts,
  activeEmployees,
  genderCounts,
  workforceCounts,
  pendingLeaves,
  recentActivities,
  onViewAllLeave,
  onReviewLeave,
  onViewAudit,
}) {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-sm font-semibold text-brand">
            Welcome, {userName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            {userRole}, Municipal HR Office
          </p>
        </div>
      </div>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(stat => <DashboardStatCard key={stat.label} {...stat} />)}
      </div>
      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)] xl:grid-rows-[auto_auto]">
        <PendingLeavePanel
          leaves={pendingLeaves}
          onReview={onReviewLeave}
          onViewAll={onViewAllLeave}
        />
        <div className="xl:row-span-2">
          <AttendanceSummary counts={attendanceCounts} employeeTotal={activeEmployees} genderCounts={genderCounts} />
        </div>
        <WorkforceStatusPanel counts={workforceCounts} />
      </div>
      <RecentActivityPanel activities={recentActivities} onViewAll={onViewAudit} />
    </>
  );
}
