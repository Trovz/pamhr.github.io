import DashboardPanel from './Panel';

export default function WorkforceStatusPanel({ counts }) {
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  let accumulated = 0;
  const segments = counts
    .filter(item => item.count > 0)
    .map(item => {
      const start = accumulated;
      accumulated += item.count / (total || 1) * 100;
      return `${item.color} ${start}% ${accumulated}%`;
    });
  const chartStyle = {
    background: segments.length
      ? `conic-gradient(${segments.join(', ')})`
      : 'conic-gradient(#e2e8f0 0% 100%)',
  };

  return (
    <DashboardPanel title="Workforce by Status">
      <div className="flex flex-wrap items-center justify-center gap-5 p-5 sm:justify-between">
        <div
          aria-label={`Workforce breakdown for ${total} active employees`}
          className="grid h-28 w-28 shrink-0 place-items-center rounded-full"
          role="img"
          style={chartStyle}
        >
          <div className="grid h-[4.5rem] w-[4.5rem] place-content-center rounded-full bg-card text-center">
            <b className="text-lg leading-tight">{total}</b>
            <span className="text-[10px] text-muted">Total</span>
          </div>
        </div>
        <ul className="grid min-w-[150px] flex-1 gap-2 text-xs">
          {counts.map(({ id, label, count, color }) => (
            <li className="flex items-center justify-between gap-3" key={id}>
              <span className="inline-flex min-w-0 items-center gap-2">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="truncate">{label}</span>
              </span>
              <b className="tabular-nums">{count}</b>
            </li>
          ))}
          {!counts.length && <li className="text-muted">No employment types available.</li>}
        </ul>
      </div>
    </DashboardPanel>
  );
}
