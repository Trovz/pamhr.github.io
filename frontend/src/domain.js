export function isDB(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return false;
    const data = value;
    const arrayFields = [
        'users', 'departments', 'types', 'salaryGrades', 'schedules', 'positions', 'employees', 'docs',
        'education', 'eligibility', 'experience', 'promotions', 'leaveTypes', 'credits', 'leaves',
        'overtime', 'holidays', 'dtr', 'allowances', 'empAllow', 'loans', 'dedTypes', 'payroll', 'audit',
    ];
    if (data.v !== 2 || !arrayFields.every(field => Array.isArray(data[field])))
        return false;
    if (data.leaveApprovals !== undefined && !Array.isArray(data.leaveApprovals))
        return false;
    if (!data.periodStatus || typeof data.periodStatus !== 'object' || Array.isArray(data.periodStatus))
        return false;
    const records = (field) => data[field].every(row => row !== null && typeof row === 'object' && !Array.isArray(row));
    if (!arrayFields.every(records))
        return false;
    if (Array.isArray(data.leaveApprovals) && !records('leaveApprovals'))
        return false;
    const users = data.users;
    const employees = data.employees;
    const salaryGrades = data.salaryGrades;
    const leaveTypes = data.leaveTypes;
    const approvals = (data.leaveApprovals || []);
    const leaveIds = new Set(data.leaves.map(leave => leave.id));
    const userIds = new Set(users.map(user => user.id));
    return users.every(user => typeof user.id === 'number' && typeof user.username === 'string' && ['Administrator', 'HR Staff'].includes(String(user.role)))
        && data.dtr.every(record => record.days === undefined || Array.isArray(record.days))
        && employees.every(employee => typeof employee.id === 'number' && typeof employee.no === 'string' && typeof employee.first === 'string' && typeof employee.last === 'string' && ['Active', 'Inactive'].includes(String(employee.status)))
        && salaryGrades.every(grade => typeof grade.id === 'number' && typeof grade.grade === 'number' && typeof grade.step === 'number' && typeof grade.rate === 'number')
        && leaveTypes.every(type => typeof type.id === 'number' && typeof type.name === 'string')
        && approvals.every(approval => typeof approval.id === 'number' && typeof approval.leaveRequestId === 'number'
            && (approval.approvedByUserId === null || typeof approval.approvedByUserId === 'number')
            && ['Approved', 'Rejected'].includes(String(approval.decision)) && typeof approval.dateActedOn === 'string'
            && typeof approval.remarks === 'string' && leaveIds.has(approval.leaveRequestId)
            && (approval.approvedByUserId === null || userIds.has(approval.approvedByUserId)));
}
export const DOC_TYPES = ['Appointment Papers', 'Personal Data Sheet', 'PRC License / Eligibility', 'Service Record', 'Medical Certificate', 'Oath of Office'];
export const NAV = [['dashboard', 'Dashboard'], ['employees', 'Employees'], ['dtr', 'DTR'], ['leave', 'Leave'], ['payroll', 'Payroll'], ['reports', 'Reports'], ['account', 'Account'], ['settings', 'Settings']];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomChars(n) {
    const bytes = crypto.getRandomValues(new Uint8Array(n));
    return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}
export const newRecoveryCode = () => [0, 1, 2].map(() => randomChars(4)).join('-');
export const newTempPassword = () => randomChars(10);
export const cleanCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const money2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money0 = new Intl.NumberFormat('en-US');
const dateLong = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
const dateShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const dateShortYear = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const weekdayShort = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
export const fm = (n) => (n < 0 ? '−' : '') + '₱' + money2.format(Math.abs(n));
export const fm0 = (n) => '₱' + money0.format(Math.round(n));
export const D = (s) => new Date(s + 'T00:00:00');
export const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const todayISO = () => iso(new Date());
export const fd = (s) => s ? dateLong.format(D(s)) : '—';
export const fdr = (a, b) => a === b ? fd(a) : `${dateShort.format(D(a))}–${dateShortYear.format(D(b))}`;
export const t12 = (t) => {
    if (!t)
        return '—'; const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const dtrTimeTo24 = (time) => {
    const match = String(time || '').trim().match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i);
    if (!match)
        return '';
    let hour = Number(match[1]) % 12;
    if (match[3].toUpperCase() === 'PM')
        hour += 12;
    return `${String(hour).padStart(2, '0')}:${match[2]}`;
};
export const mins = (t) => {
    if (!t)
        return 0; const [h, m] = t.split(':').map(Number); return h * 60 + m;
};
export const nid = (a) => a.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;
export const ename = (e) => {
    if (!e)
        return '(removed)';
    const middleInitial = String(e.mi || '').trim().replace(/\.+$/, '');
    return `${String(e.last || '').trim()}, ${String(e.first || '').trim()}${middleInitial ? ` ${middleInitial}.` : ''}`;
};
export const ini = (e) => (e.first[0] + e.last[0]).toUpperCase();
export function compareEmployeesByLastName(a, b) {
    return String(a?.last || '').localeCompare(String(b?.last || ''), 'en', { sensitivity: 'base' })
        || String(a?.first || '').localeCompare(String(b?.first || ''), 'en', { sensitivity: 'base' })
        || String(a?.mi || '').localeCompare(String(b?.mi || ''), 'en', { sensitivity: 'base' })
        || (Number(a?.id) || 0) - (Number(b?.id) || 0);
}
export const sortEmployeesByLastName = (employees) => [...employees].sort(compareEmployeesByLastName);
export const sgName = (db, id) => { const s = db.salaryGrades.find(x => x.id === id); return s ? `SG-${s.grade} · Step ${s.step}` : '—'; };
export const isAnnualLeaveType = (name) => ['Vacation Leave', 'Sick Leave'].includes(name);
export function isPermanentEmployee(db, employeeId) {
    const employee = db.employees.find(e => String(e.id) === String(employeeId));
    return db.types.some(type => type.id === employee?.typeId && type.name === 'Permanent');
}
export function employeeMayUseLeaveType(db, employeeId, leaveTypeId) {
    const employee = db.employees.find(e => String(e.id) === String(employeeId));
    const leaveType = db.leaveTypes.find(type => String(type.id) === String(leaveTypeId));
    return !!employee && !!leaveType && (!isAnnualLeaveType(leaveType.name) || isPermanentEmployee(db, employeeId));
}
export function resetIneligibleAnnualLeaveCredits(db, employeeId) {
    if (isPermanentEmployee(db, employeeId))
        return;
    const annualLeaveIds = new Set(db.leaveTypes.filter(type => isAnnualLeaveType(type.name)).map(type => type.id));
    db.credits.filter(credit => String(credit.empId) === String(employeeId) && annualLeaveIds.has(credit.typeId)).forEach(credit => {
        credit.total = 0;
        credit.used = 0;
        credit.openingBalance = null;
        credit.balanceAsOf = null;
    });
}
export function migrateLeaveApprovals(db) {
    if (Array.isArray(db.leaveApprovals))
        return db;
    let nextId = 0;
    db.leaveApprovals = db.leaves.flatMap((leave) => {
        if (!['Approved', 'Rejected'].includes(leave.status))
            return [];
        const user = db.users.find(account => account.name === leave.approvedBy || account.username === leave.approvedBy);
        return [{
            id: ++nextId,
            leaveRequestId: leave.id,
            approvedByUserId: user?.id ?? null,
            decision: leave.status,
            dateActedOn: leave.approvedOn || leave.filed || todayISO(),
            remarks: leave.remarks || '',
            ...(!user && leave.approvedBy ? { legacyActor: leave.approvedBy } : {}),
        }];
    });
    return db;
}
export function calcLeaveAccrual(openingBalance, balanceAsOf, asOf = todayISO()) {
    const start = new Date(`${balanceAsOf}T00:00:00Z`), end = new Date(`${asOf}T00:00:00Z`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start)
        return r2(openingBalance);
    let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
    const anniversaryDay = Math.min(start.getUTCDate(), new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate());
    if (end.getUTCDate() < anniversaryDay)
        months--;
    return r2(openingBalance + Math.max(0, months) * 1.25);
}
export function seed() {
    const db = { v: 2 };
    db.users = [
        { id: 1, username: 'hr.admin', password: 'admin123', role: 'Administrator', name: 'HR Admin', email: 'hr.admin@pamplona.gov.ph', lastLogin: null },
        { id: 2, username: 'hr.staff', password: 'staff123', role: 'HR Staff', name: 'HR Staff', email: 'hr.staff@pamplona.gov.ph', lastLogin: null },
    ];
    db.departments = ['Mayor’s Office', 'Accounting', 'Treasury', 'Rural Health Unit', 'General Services', 'Engineering Office', 'Municipal HR Office'].map((name, i) => ({ id: i + 1, name }));
    db.types = ['Permanent', 'Casual', 'Job Order'].map((name, i) => ({ id: i + 1, name }));
    db.salaryGrades = [[1, 1, 13530], [3, 1, 14061], [14, 4, 33500], [15, 2, 35200], [15, 3, 36619], [18, 1, 43030], [24, 1, 87315]].map(([grade, step, rate], i) => ({ id: i + 1, grade, step, rate }));
    db.schedules = [{ id: 1, name: '8:00 AM – 5:00 PM', amIn: '08:00', amOut: '12:00', pmIn: '13:00', pmOut: '17:00' }];
    const positions = [['Administrative Officer IV', 'PLT-ADM-0004'], ['Municipal Accountant', 'PLT-ACC-0001'], ['Nurse II', 'PLT-NUR-0007'], ['Utility Worker I', 'PLT-UTL-0012'], ['Administrative Aide III', 'PLT-ADA-0030'], ['Engineer II', 'PLT-ENG-0003'], ['Midwife II', 'PLT-MID-0005'], ['Driver I', 'PLT-DRV-0002'], ['Administrative Officer II', 'PLT-ADM-0009']];
    db.positions = positions.map(([title, item], i) => ({ id: i + 1, title, item }));
    const employees = [
        ['Maria', 'L', 'Santos', 'Female', 'Married', '1988-02-14', 1, 1, 1, 4, '2015-03-12', 'Active', false],
        ['Juan', 'P', 'dela Cruz', 'Male', 'Married', '1979-07-30', 2, 2, 1, 7, '2012-06-03', 'Active', false],
        ['Ana', 'M', 'Reyes', 'Female', 'Married', '1991-04-08', 4, 3, 1, 5, '2018-01-20', 'Active', true],
        ['Pedro', 'C', 'Bautista', 'Male', 'Single', '1995-11-02', 5, 4, 2, 1, '2021-08-15', 'Active', false],
        ['Liza', 'R', 'Mercado', 'Female', 'Single', '1998-09-19', 3, 5, 3, 1, '2023-02-01', 'Active', false],
        ['Carlos', 'T', 'Rivera', 'Male', 'Married', '1985-01-25', 6, 6, 1, 6, '2016-09-09', 'Active', false],
        ['Elena', 'S', 'Garcia', 'Female', 'Married', '1987-12-05', 4, 7, 1, 3, '2014-11-14', 'Active', true],
        ['Ramon', 'D', 'Villanueva', 'Male', 'Single', '1993-05-17', 5, 8, 2, 2, '2022-05-02', 'Inactive', false],
    ];
    db.employees = employees.map((e, i) => ({
        id: i + 1, no: 'EMP-' + String([1, 14, 27, 33, 41, 52, 60, 71][i]).padStart(4, '0'),
        first: e[0], mi: e[1], last: e[2], sex: e[3], civil: e[4], birth: e[5],
        contact: '0917 000 00' + String(10 + i), email: `${e[0][0]}.${e[2].replace(/ /g, '')}`.toLowerCase() + '@pamplona.gov.ph',
        address: `Purok ${i % 5 + 1}, Poblacion, Pamplona, Camarines Sur`, deptId: e[6], posId: e[7], typeId: e[8], sgId: e[9], schedId: 1, hired: e[10], status: e[11], rhu: e[12],
    }));
    db.docs = [];
    db.employees.forEach((e) => DOC_TYPES.forEach((type, j) => db.docs.push({ empId: e.id, type, date: (e.id + j) % 7 === 0 || (e.id === 3 && j === 3) ? null : e.hired })));
    db.education = [{ id: 1, empId: 3, level: 'College', school: 'Bicol University', course: 'BS Nursing', year: '2012' }, { id: 2, empId: 3, level: 'Secondary', school: 'Pamplona National High School', course: '—', year: '2008' }];
    db.eligibility = [{ id: 1, empId: 3, name: 'Professional Regulation Commission — Nurse', rating: '82.40', date: '2012-11-18', license: '0712345' }];
    db.experience = [{ id: 1, empId: 3, agency: 'Bicol Medical Center', position: 'Staff Nurse', from: '2013-02-01', to: '2017-12-31' }];
    db.promotions = [{ id: 1, empId: 3, date: '2022-01-03', oldPos: 'Nurse I', newPos: 'Nurse II', oldSg: 'SG-11 · Step 4', newSg: 'SG-15 · Step 3' }];
    db.leaveTypes = [{ id: 1, name: 'Vacation Leave', annual: 15 }, { id: 2, name: 'Sick Leave', annual: 15 }, { id: 3, name: 'Special Privilege Leave', annual: 3 }, { id: 4, name: 'Compensatory Time-Off (CTO)', annual: 0 }];
    db.credits = [];
    db.employees.forEach((e) => db.leaveTypes.forEach((t) => db.credits.push({ empId: e.id, typeId: t.id, total: isAnnualLeaveType(t.name) && !isPermanentEmployee(db, e.id) ? 0 : t.annual, used: 0 })));
    const credit = (e, t) => db.credits.find((c) => c.empId === e && c.typeId === t);
    credit(3, 1).used = 2.5;
    credit(3, 2).used = 6;
    credit(3, 4).total = 4;
    credit(3, 4).used = 1.5;
    db.leaves = [
        { id: 1, empId: 1, typeId: 1, start: '2026-10-20', end: '2026-10-22', days: 3, reason: 'Family trip', status: 'Pending', filed: '2026-10-12' },
        { id: 2, empId: 2, typeId: 2, start: '2026-10-21', end: '2026-10-21', days: 1, reason: 'Fever', status: 'Pending', filed: '2026-10-20' },
        { id: 3, empId: 3, typeId: 4, start: '2026-10-23', end: '2026-10-23', days: 1, reason: 'CTO from overtime', status: 'Approved', filed: '2026-10-19', approvedBy: 'HR Admin', approvedOn: '2026-10-19', remarks: '' },
        { id: 4, empId: 4, typeId: 3, start: '2026-10-27', end: '2026-10-27', days: 1, reason: 'Personal', status: 'Rejected', filed: '2026-10-22', approvedBy: 'HR Admin', approvedOn: '2026-10-23', remarks: 'Short staffed that day' },
        { id: 5, empId: 5, typeId: 1, start: '2026-11-03', end: '2026-11-05', days: 3, reason: 'Rest', status: 'Pending', filed: '2026-10-28' },
    ];
    db.leaveApprovals = db.leaves.filter((leave) => ['Approved', 'Rejected'].includes(leave.status)).map((leave, i) => ({
        id: i + 1, leaveRequestId: leave.id, approvedByUserId: 1, decision: leave.status, dateActedOn: leave.approvedOn || leave.filed, remarks: leave.remarks || '',
    }));
    db.overtime = [{ id: 1, empId: 3, date: '2026-10-10', hours: 8, cto: 1.25, status: 'Approved' }, { id: 2, empId: 6, date: '2026-10-28', hours: 3, cto: 0.47, status: 'Pending' }];
    db.holidays = [['2026-11-01', 'All Saints’ Day'], ['2026-11-02', 'All Souls’ Day'], ['2026-11-30', 'Bonifacio Day'], ['2026-12-25', 'Christmas Day'], ['2026-12-30', 'Rizal Day']].map(([date, name], i) => ({ id: i + 1, date, name }));
    db.dtr = [];
    const addDtr = (empId, periodId, absent = 0, lateMin = 0) => {
        const p = periodById(periodId);
        db.dtr.push({ id: db.dtr.length + 1, empId, periodId, present: workdays(db, p.start, p.end) - absent, absent, lateMin, days: [] });
    };
    db.employees.filter((e) => e.status === 'Active').forEach((e) => addDtr(e.id, '2026-10-a', e.id === 3 ? 1 : 0, e.id === 2 ? 9 : e.id === 5 ? 25 : 0));
    addDtr(3, '2026-10-b', 1, 14);
    db.allowances = [{ id: 1, name: 'PERA', monthly: 2000 }];
    db.empAllow = db.employees.filter((e) => e.typeId !== 3).map((e) => ({ empId: e.id, allowId: 1 }));
    db.loans = [{ id: 1, empId: 3, name: 'GSIS Salary Loan', perPeriod: 812 }];
    db.dedTypes = [{ id: 1, name: 'GSIS', kind: 'pct', value: .09 }, { id: 2, name: 'PhilHealth', kind: 'pct', value: .025 }, { id: 3, name: 'Pag-IBIG', kind: 'flat', value: 200 }];
    db.periodStatus = {};
    db.payroll = [];
    db.audit = [['hr.admin', 'Approved leave request', 'LeaveApproval'], ['hr.admin', 'Processed payroll', 'Payroll'], ['hr.admin', 'Added DTR record', 'DTR'], ['hr.admin', 'Recorded promotion', 'Promotion']].map((a, i) => ({ id: i + 1, ts: new Date(Date.now() - i * 36e5).toISOString(), user: a[0], action: a[1], table: a[2], detail: '' }));
    const p = periodById('2026-10-a');
    db.employees.filter((e) => e.status === 'Active').forEach((e) => createPayroll(db, e, p, 'hr.admin'));
    return db;
}
// Pay periods are generated from the calendar: the 1st–15th ("a") and the 16th–end of month ("b").
// The list starts when the system went live and runs to a few months past today, so it never runs out.
export const FIRST_PERIOD_MONTH = '2026-10';
export const MONTHS_AHEAD = 3;
const periodOf = (y, m, half) => {
    const mm = String(m + 1).padStart(2, '0'), last = new Date(y, m + 1, 0).getDate();
    const start = `${y}-${mm}-${half === 'a' ? '01' : '16'}`, end = `${y}-${mm}-${half === 'a' ? '15' : last}`;
    return { id: `${y}-${mm}-${half}`, start, end, label: fdr(start, end).replace(/, \d{4}$/, '') + ', ' + y };
};
export function periods(asOf = todayISO()) {
    const [fy, fm] = FIRST_PERIOD_MONTH.split('-').map(Number), [ty, tm] = asOf.split('-').map(Number);
    const count = Math.max(1, (ty - fy) * 12 + (tm - fm) + 1 + MONTHS_AHEAD);
    const out = [];
    for (let i = 0; i < count; i++) {
        const y = fy + Math.floor((fm - 1 + i) / 12), m = (fm - 1 + i) % 12;
        out.push(periodOf(y, m, 'a'), periodOf(y, m, 'b'));
    }
    return out;
}
export function periodById(id) {
    const m = /^(\d{4})-(\d{2})-([ab])$/.exec(String(id || ''));
    if (!m || +m[2] < 1 || +m[2] > 12)
        return undefined;
    return periodOf(+m[1], +m[2] - 1, m[3]);
}
export function periodForDate(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    return m ? periodById(`${m[1]}-${m[2]}-${+m[3] <= 15 ? 'a' : 'b'}`) : undefined;
}
export function dtrCalendar(db, period) {
    const dates = [];
    for (let date = D(period.start); date <= D(period.end); date.setDate(date.getDate() + 1)) {
        const dateString = iso(date), holiday = db.holidays.find(item => item.date === dateString);
        const weekend = date.getDay() === 0 || date.getDay() === 6;
        dates.push({
            date: dateString,
            weekday: weekdayShort.format(date),
            kind: holiday ? 'Holiday' : weekend ? 'Rest day' : 'Workday',
            holidayName: holiday?.name || '',
        });
    }
    return dates;
}
export function summarizeDtrDays(db, employee, period, days) {
    if (!employee || !period || !Array.isArray(days))
        return { error: 'Choose a valid employee and pay period.' };
    const workDates = dtrCalendar(db, period).filter(day => day.kind === 'Workday').map(day => day.date);
    if (days.length !== workDates.length)
        return { error: 'Enter a status for every scheduled workday in this period.' };
    const entries = new Map();
    for (const day of days) {
        if (entries.has(day.date))
            return { error: 'A workday is listed more than once.' };
        entries.set(day.date, day);
    }
    if (workDates.some(date => !entries.has(date)) || [...entries.keys()].some(date => !workDates.includes(date)))
        return { error: 'Daily entries must match the workdays in this pay period.' };
    const schedule = db.schedules.find(item => item.id === employee.schedId) || db.schedules[0];
    if (!schedule)
        return { error: 'Assign a work schedule before recording daily time.' };
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    const normalized = [];
    let present = 0, absent = 0, lateMin = 0;
    for (const date of workDates) {
        const day = entries.get(date), status = String(day.status || '');
        if (!['Present', 'Absent', 'Leave'].includes(status))
            return { error: `Choose Present, Absent, or approved Leave for ${fd(date)}.` };
        if (status === 'Leave') {
            const approvedLeave = db.leaves.some(leave => leave.empId === employee.id
                && leave.status === 'Approved' && leave.start <= date && leave.end >= date);
            if (!approvedLeave)
                return { error: `${fd(date)} can be marked Leave only when an approved leave covers that date.` };
            normalized.push({ date, status, amIn: '', amOut: '', pmIn: '', pmOut: '' });
            continue;
        }
        if (status === 'Absent') {
            absent++;
            normalized.push({ date, status, amIn: '', amOut: '', pmIn: '', pmOut: '' });
            continue;
        }
        const times = [day.amIn, day.amOut, day.pmIn, day.pmOut].map(value => String(value || ''));
        if (times.some(value => !timePattern.test(value)))
            return { error: `Enter all four AM/PM times for ${fd(date)}.` };
        const [amIn, amOut, pmIn, pmOut] = times;
        if (!(mins(amIn) < mins(amOut) && mins(amOut) <= mins(pmIn) && mins(pmIn) < mins(pmOut)))
            return { error: `Check the AM/PM time order for ${fd(date)}.` };
        present++;
        lateMin += Math.max(0, mins(amIn) - mins(schedule.amIn))
            + Math.max(0, mins(pmIn) - mins(schedule.pmIn));
        normalized.push({ date, status, amIn, amOut, pmIn, pmOut });
    }
    return { days: normalized, present, absent, lateMin };
}
export const calcLateDeduction = (monthly, lateDays) => r2(lateDays * monthly / 22);
export const currentPeriodId = (asOf = todayISO()) => periodForDate(asOf).id;
export function calcPay(db, e, p) {
    const sg = db.salaryGrades.find(s => s.id === e.sgId), monthly = sg ? sg.rate : 0, basic = r2(monthly / 2), hazard = e.rhu ? r2(basic * .1) : 0;
    const other = r2(db.empAllow.filter(a => a.empId === e.id).reduce((s, a) => s + (db.allowances.find(x => x.id === a.allowId)?.monthly ?? 0) / 2, 0));
    const gross = r2(basic + hazard + other);
    const dtr = db.dtr.find(d => d.empId === e.id && d.periodId === p.id);
    const daysAbsent = dtr?.absent ?? 0, lateMin = dtr?.lateMin ?? 0, lateDays = cscLateDays(lateMin);
    const absentDed = r2(daysAbsent * monthly / 22), lateDed = calcLateDeduction(monthly, lateDays);
    const items = e.typeId !== 3 ? db.dedTypes.map(t => ({ name: t.name, amount: r2((t.kind === 'pct' ? monthly * t.value : t.value) / 2) })).concat(db.loans.filter(l => l.empId === e.id).map(l => ({ name: l.name, amount: l.perPeriod }))) : [];
    const otherDed = r2(items.reduce((s, i) => s + i.amount, 0));
    return { empId: e.id, periodId: p.id, monthly, basic, hazard, other, gross, daysAbsent, absentDed, lateMin, lateDays, lateDed, items, otherDed, net: r2(gross - absentDed - lateDed - otherDed) };
}
export function createPayroll(db, e, p, by) {
    const r = calcPay(db, e, p);
    r.id = nid(db.payroll);
    r.status = 'Processing';
    r.processedBy = by;
    r.processedOn = todayISO();
    db.payroll.push(r);
    return r;
}

export function missingDtrEmployees(db, periodId) {
    return db.employees.filter(employee => employee.status === 'Active'
        && !dtrRecordComplete(db, employee.id, periodId));
}
export function dtrRecordComplete(db, employeeId, periodId) {
    const record = db.dtr.find(item => item.empId === employeeId && item.periodId === periodId);
    if (!record)
        return false;
    if (db.periodStatus[periodId] === 'Finalized')
        return true;
    const period = periodById(periodId);
    return Boolean(period && Array.isArray(record.days)
        && record.days.length === workdays(db, period.start, period.end));
}

// Keeps one employee's payroll in step with their DTR for a pay period.
// - DTR added: a Processing payroll record is created (active employees only).
// - DTR edited: the Processing record is recalculated with the new absences and late time.
// - DTR removed: the Processing record is removed, so nobody is paid without a DTR.
// Finalized periods and records are never touched.
export function payrollSyncPlan(db, empId, periodId) {
    const period = periodById(periodId), emp = db.employees.find(e => e.id === empId);
    if (!period || !emp || db.periodStatus[periodId] === 'Finalized')
        return { action: null };
    const existing = db.payroll.find(r => r.empId === empId && r.periodId === periodId);
    if (existing && existing.status === 'Finalized')
        return { action: null };
    const hasDtr = dtrRecordComplete(db, empId, periodId);
    if (!hasDtr)
        return existing ? { action: 'remove', id: existing.id } : { action: null };
    if (existing)
        return { action: 'update', id: existing.id, values: calcPay(db, emp, period) };
    if (emp.status !== 'Active')
        return { action: null };
    return { action: 'create', values: calcPay(db, emp, period) };
}
export function syncPayrollForDtr(db, empId, periodId, by, today = todayISO()) {
    const plan = payrollSyncPlan(db, empId, periodId);
    if (plan.action === 'create')
        db.payroll.push({ ...plan.values, id: nid(db.payroll), status: 'Processing', processedBy: by, processedOn: today });
    else if (plan.action === 'update')
        Object.assign(db.payroll.find(r => r.id === plan.id), plan.values, { processedBy: by, processedOn: today });
    else if (plan.action === 'remove')
        db.payroll = db.payroll.filter(r => r.id !== plan.id);
    return plan.action;
}

export function autoCreatePayrollDrafts(db, asOf = todayISO()) {
    let created = 0;
    const active = db.employees.filter((employee) => employee.status === 'Active');

    periods(asOf).forEach((period) => {
        if (period.end >= asOf || db.periodStatus[period.id] === 'Finalized')
            return;

        if (missingDtrEmployees(db, period.id).length)
            return;

        active.forEach((employee) => {
            if (db.payroll.some((record) => record.empId === employee.id && record.periodId === period.id))
                return;
            createPayroll(db, employee, period, 'System');
            created++;
        });
    });

    return created;
}
export function cscLateDays(totalMinutes) {
    const m = Math.max(0, Math.floor(Number(totalMinutes) || 0)), hours = Math.floor(m / 60), rest = m % 60;
    return (hours * 125 + Math.max(0, Math.ceil(25 * rest / 12 - 0.5))) / 1000;
}
export function dtrStatus(record) {
    if (!record)
        return 'Not recorded';
    if (record.days?.length && record.present === 0 && record.absent === 0 && record.days.every(day => day.status === 'Leave'))
        return 'On Leave';
    return record.absent > 0 ? 'Absent' : record.lateMin > 0 ? 'Late' : 'Present';
}
export function migrateDtr(db) {
    db.payroll = db.payroll.map(r => ({ lateMin: 0, lateDays: 0, lateDed: 0, ...r }));
    if (!db.dtr.some(d => d.date !== undefined))
        return db;
    const groups = new Map();
    db.dtr.filter(d => d.date !== undefined).forEach(d => {
        const period = periodForDate(d.date);
        if (!period)
            return;
        const calendarDay = dtrCalendar(db, period).find(day => day.date === d.date);
        if (!calendarDay || calendarDay.kind !== 'Workday')
            return;
        const key = `${d.empId}|${period.id}`, g = groups.get(key) || { empId: d.empId, periodId: period.id, present: 0, absent: 0, lateMin: 0, days: [] };
        const status = d.absent ? 'Absent' : 'Present';
        const day = {
            date: d.date,
            status,
            amIn: d.amIn || '',
            amOut: d.amOut || '',
            pmIn: d.pmIn || '',
            pmOut: d.pmOut || '',
        };
        g.days.push(day);
        if (d.absent)
            g.absent++;
        else {
            g.present++;
            const employee = db.employees.find(item => item.id === d.empId);
            const schedule = db.schedules.find(item => item.id === employee?.schedId) || db.schedules[0];
            if (schedule)
                g.lateMin += Math.max(0, mins(day.amIn) - mins(schedule.amIn))
                    + Math.max(0, mins(day.pmIn) - mins(schedule.pmIn));
        }
        groups.set(key, g);
    });
    const kept = db.dtr.filter(d => d.date === undefined && d.periodId !== undefined);
    const migrated = [...groups.values()].map(group => {
        const period = periodById(group.periodId), employee = db.employees.find(item => item.id === group.empId);
        const summary = summarizeDtrDays(db, employee, period, group.days);
        if (summary.error)
            group.days = [];
        else
            Object.assign(group, summary);
        return group;
    });
    db.dtr = [...kept, ...migrated].map((d, i) => ({ ...d, id: i + 1 }));
    return db;
}
export function holidayLocked(db, date) {
    const p = periodForDate(date);
    return Boolean(p && db.periodStatus[p.id] === 'Finalized');
}
export function resyncDtrForDate(db, date) {
    const p = periodForDate(date);
    if (!p || db.periodStatus[p.id] === 'Finalized')
        return 0;
    const total = workdays(db, p.start, p.end);
    let changed = 0;
    db.dtr.filter(r => r.periodId === p.id).forEach(r => {
        if (Array.isArray(r.days) && r.days.length) {
            const employee = db.employees.find(item => item.id === r.empId);
            const days = r.days.filter(day => day.date !== date);
            const summary = summarizeDtrDays(db, employee, p, days);
            if (!summary.error) {
                if (r.present !== summary.present || r.absent !== summary.absent || r.lateMin !== summary.lateMin || r.days.length !== summary.days.length) {
                    Object.assign(r, summary);
                    changed++;
                }
                return;
            }
        }
        const present = Math.max(0, total - r.absent);
        if (present !== r.present) {
            r.present = present;
            changed++;
        }
    });
    return changed;
}
const deptGroups = (db) => [...db.departments.map(d => ({ id: d.id, name: d.name })), { id: null, name: 'No department' }];
const inDept = (db, e, g) => g.id === null ? !db.departments.some(d => d.id === e.deptId) : e.deptId === g.id;
const rateOf = (db, e) => db.salaryGrades.find(s => s.id === e.sgId)?.rate ?? 0;
export function reportHeadcount(db) {
    const rows = deptGroups(db).map(g => {
        const es = db.employees.filter(e => inDept(db, e, g)), active = es.filter(e => e.status === 'Active');
        return { dept: g.name, active: active.length, inactive: es.length - active.length, total: es.length, avgRate: active.length ? r2(active.reduce((n, e) => n + rateOf(db, e), 0) / active.length) : 0 };
    }).filter(r => r.total > 0);
    const active = db.employees.filter(e => e.status === 'Active');
    return { rows, totals: { active: active.length, inactive: db.employees.length - active.length, total: db.employees.length, avgRate: active.length ? r2(active.reduce((n, e) => n + rateOf(db, e), 0) / active.length) : 0 } };
}
export function reportAttendance(db, periodId) {
    const rows = deptGroups(db).map(g => {
        const es = db.employees.filter(e => e.status === 'Active' && inDept(db, e, g)), recs = db.dtr.filter(d => d.periodId === periodId && es.some(e => e.id === d.empId));
        const recorded = recs.filter(record => dtrRecordComplete(db, record.empId, periodId)).length;
        return { dept: g.name, employees: es.length, recorded, present: recs.reduce((n, d) => n + d.present, 0), absent: recs.reduce((n, d) => n + d.absent, 0), lateMin: recs.reduce((n, d) => n + d.lateMin, 0) };
    }).filter(r => r.employees > 0);
    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    return { rows, totals: { employees: sum('employees'), recorded: sum('recorded'), present: sum('present'), absent: sum('absent'), lateMin: sum('lateMin') } };
}
export function reportPayroll(db, periodId) {
    const recs = db.payroll.filter(r => r.periodId === periodId);
    const rows = deptGroups(db).map(g => {
        const mine = recs.filter(r => { const e = db.employees.find(x => x.id === r.empId); return e && inDept(db, e, g); });
        const gross = r2(mine.reduce((n, r) => n + r.gross, 0)), net = r2(mine.reduce((n, r) => n + r.net, 0));
        return { dept: g.name, employees: mine.length, gross, deductions: r2(gross - net), net };
    }).filter(r => r.employees > 0);
    const gross = r2(rows.reduce((n, r) => n + r.gross, 0)), net = r2(rows.reduce((n, r) => n + r.net, 0));
    return { rows, totals: { employees: rows.reduce((n, r) => n + r.employees, 0), gross, deductions: r2(gross - net), net } };
}
export function workdays(db, a, b) {
    let n = 0;
    for (let d = D(a); d <= D(b); d.setDate(d.getDate() + 1)) {
        const w = d.getDay();
        if (w !== 0 && w !== 6 && !db.holidays.some(h => h.date === iso(d)))
            n++;
    }
    return n;
}