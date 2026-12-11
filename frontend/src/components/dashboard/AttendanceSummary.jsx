import { Clock, UserCheck, UserX } from 'lucide-react';
import DashboardPanel from './Panel';

const statusIcons = {
  Present: { icon: UserCheck, color: 'text-green-600' },
  Late: { icon: Clock, color: 'text-amber-600' },
  Absent: { icon: UserX, color: 'text-red-600' },
};

export default function AttendanceSummary({ counts, employeeTotal, genderCounts }) {
  const genderTotal = genderCounts.Male + genderCounts.Female;
  const malePercent = genderTotal ? genderCounts.Male / genderTotal * 100 : 0;
  const femalePercent = genderTotal ? genderCounts.Female / genderTotal * 100 : 0;

  return (
    <DashboardPanel title="Attendance this period">
      <div className="flex flex-1 flex-col justify-center gap-6 p-5">
        {Object.entries(counts).map(([label, count]) => {
          const visual = statusIcons[label];
          const Icon = visual?.icon;
          return (
            <div className="flex items-center gap-3 text-sm" key={label}>
              <span className="flex w-36 items-center gap-2">
                {Icon && <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${visual.color}`} />}
                {label}
              </span>
              <div className="h-2 flex-1 rounded bg-slate-100">
                <div
                  className="h-2 rounded bg-brand"
                  style={{ width: `${employeeTotal ? Math.max(count ? 3 : 0, count / employeeTotal * 100) : 0}%` }}
                />
              </div>
              <b>{count}</b>
            </div>
          );
        })}
        <p className="border-t border-line pt-4 text-xs text-muted">Out of {employeeTotal} active employees</p>
        <div className="border-t border-line pt-4">
          <h4 className="mb-3 text-sm font-bold">GAD Gender Ratio</h4>
          <div className="mb-1.5 flex justify-between text-xs text-muted">
            <span>Male</span>
            <span>Female</span>
          </div>
          <div
            aria-label={`Male ${genderCounts.Male}, Female ${genderCounts.Female} among ${genderTotal} active employees`}
            className="flex h-2 overflow-hidden rounded-full bg-slate-100"
            role="img"
          >
            <span className="h-full bg-blue-500" style={{ width: `${malePercent}%` }} />
            <span className="h-full bg-pink-500" style={{ width: `${femalePercent}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-sm font-bold tabular-nums">
            <span>{genderCounts.Male}</span>
            <span>{genderCounts.Female}</span>
          </div>
        </div>
      </div>
    </DashboardPanel>
  );
}
