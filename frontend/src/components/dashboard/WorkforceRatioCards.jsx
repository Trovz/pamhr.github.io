import { BriefcaseBusiness, UserRound, UsersRound } from 'lucide-react';
import { Card } from '../ui/card';

function RatioCard({ title, icon: Icon, count, total, firstLabel, secondLabel, firstColor, secondColor }) {
  const firstPercent = total ? count / total * 100 : 0;
  const secondCount = total - count;
  const secondPercent = total ? secondCount / total * 100 : 0;

  return (
    <Card className="min-w-0 overflow-hidden rounded-md border-line bg-card shadow-card">
      <div className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-muted">{title}</h3>
          <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{count}</p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br ${firstColor}`}>
          <Icon aria-hidden="true" className="h-5 w-5 text-white" />
        </span>
      </div>
      <div className="px-5 pb-5">
        <div
          aria-label={`${firstLabel}: ${count}, ${secondLabel}: ${secondCount}, among ${total} active employees`}
          className="flex h-2.5 overflow-hidden rounded-full bg-slate-100"
          role="img"
        >
          <span className={`h-full bg-gradient-to-r ${firstColor}`} style={{ width: `${firstPercent}%` }} />
          {secondLabel && <span className={`h-full bg-gradient-to-r ${secondColor}`} style={{ width: `${secondPercent}%` }} />}
        </div>
        <div className="mt-2 flex justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full bg-gradient-to-r ${firstColor}`} />
            {firstLabel} <b className="tabular-nums">{count}</b>
          </span>
          {secondLabel
            ? <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full bg-gradient-to-r ${secondColor}`} />
              {secondLabel} <b className="tabular-nums">{secondCount}</b>
            </span>
            : <span className="text-muted">of {total} active employees</span>}
        </div>
      </div>
    </Card>
  );
}

export default function WorkforceRatioCards({ activeEmployees, genderCounts, workforceCounts }) {
  const genderTotal = genderCounts.Male + genderCounts.Female;
  const permanentCount = workforceCounts.find(item => item.label.trim().toLowerCase() === 'permanent')?.count ?? 0;
  const jobOrderCount = workforceCounts.find(item => item.label.trim().toLowerCase() === 'job order')?.count ?? 0;

  return (
    <section aria-label="Workforce ratios" className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <RatioCard
        title="GAD Gender Ratio"
        icon={UsersRound}
        count={genderCounts.Male}
        total={genderTotal}
        firstLabel="Male"
        secondLabel="Female"
        firstColor="from-blue-600 to-cyan-400"
        secondColor="from-pink-500 to-rose-400"
      />
      <RatioCard
        title="Permanent Employees"
        icon={UserRound}
        count={permanentCount}
        total={activeEmployees}
        firstLabel="Permanent"
        firstColor="from-emerald-600 to-teal-400"
      />
      <RatioCard
        title="Job Order Employees"
        icon={BriefcaseBusiness}
        count={jobOrderCount}
        total={activeEmployees}
        firstLabel="Job Order"
        firstColor="from-violet-600 to-fuchsia-400"
      />
    </section>
  );
}
