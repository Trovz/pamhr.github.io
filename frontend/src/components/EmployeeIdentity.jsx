import { ename, ini } from '../domain';

export default function EmployeeIdentity({ employee, showNumber = false, className = '' }) {
  if (!employee)
    return <span className={className}>{ename(employee)}</span>;

  return (
    <span className={`flex min-w-0 items-center gap-2 ${className}`}>
      <span aria-hidden="true" className="avatar">{ini(employee)}</span>
      <span className="min-w-0">
        <b className="block truncate">{ename(employee)}</b>
        {showNumber && <small className="text-muted">{employee.no}</small>}
      </span>
    </span>
  );
}
