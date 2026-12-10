export const ADMIN = 'Administrator';
export const STAFF = 'HR Staff';
const BOTH = [ADMIN, STAFF];
const only = [ADMIN];

const text = (req = false, max = 1000) => ({ t: 'text', req, max });
const int = (req = false) => ({ t: 'int', req });
const real = (req = false) => ({ t: 'real', req });
const date = (req = false) => ({ t: 'date', req });
const time = () => ({ t: 'time', req: true });
const oneOf = (values, req = true) => ({ t: 'text', req, values });

export const TABLES = {
    departments: { cols: { name: text(true, 255) }, perms: { create: only, update: only, delete: only } },
    types: { cols: { name: text(true, 255) }, perms: { create: only, update: only, delete: only } },
    salaryGrades: { cols: { grade: int(true), step: int(true), rate: real(true) }, perms: { create: only, update: only, delete: only } },
    schedules: { cols: { name: text(true, 255), amIn: time(), amOut: time(), pmIn: time(), pmOut: time() }, perms: { create: only, update: only, delete: only } },
    positions: { cols: { title: text(true, 255), item: text(true, 255) }, perms: { create: only, update: only, delete: only } },
    employees: {
        cols: {
            no: text(true, 100), first: text(true, 255), mi: text(false, 20), last: text(true, 255), sex: text(false, 50), civil: text(false, 50), birth: date(), contact: text(false, 100), email: text(false, 255), address: text(),
            deptId: int(true), posId: int(true), typeId: int(true), sgId: int(), schedId: int(), hired: date(), status: oneOf(['Active', 'Inactive'], false), rhu: { t: 'bool', req: false },
        },
        perms: { create: BOTH, update: BOTH, delete: only },
    },
    docs: { cols: { empId: int(true), type: text(true, 255), date: date() }, perms: { create: BOTH, update: BOTH, delete: only } },
    education: { cols: { empId: int(true), level: text(false, 255), school: text(false, 255), course: text(false, 255), year: text(false, 20) }, perms: { create: BOTH, update: BOTH, delete: only } },
    eligibility: {
        cols: {
            empId: int(true), name: text(false, 255), rating: text(false, 100), date: date(), place: text(false, 255),
            license: text(false, 100), licenseDate: date(), notApplicable: { t: 'bool', req: false },
            documentPath: text(false, 512), documentName: text(false, 255), documentMime: text(false, 100),
        },
        perms: { create: BOTH, update: BOTH, delete: only },
    },
    experience: { cols: { empId: int(true), agency: text(false, 255), position: text(false, 255), from: date(), to: date() }, perms: { create: BOTH, update: BOTH, delete: only } },
    promotions: { cols: { empId: int(true), date: date(), oldPos: text(false, 255), newPos: text(false, 255), oldSg: text(false, 50), newSg: text(false, 50) }, perms: { create: BOTH, update: BOTH, delete: only } },
    leaveTypes: { cols: { name: text(true, 255), annual: real() }, perms: { create: only, update: only, delete: only } },
    credits: { cols: { empId: int(true), typeId: int(true), total: real(), used: real(), openingBalance: real(), balanceAsOf: date() }, perms: { create: BOTH, update: only, delete: only } },
    leaves: {
        cols: { empId: int(true), typeId: int(true), start: date(true), end: date(true), days: real(true), reason: text(), status: oneOf(['Pending', 'Approved', 'Rejected'], false), filed: date(true) },
        perms: { create: BOTH, update: BOTH, delete: only },
    },
    leaveApprovals: { cols: {}, perms: {} },
    overtime: { cols: { empId: int(true), date: date(true), hours: real(true), cto: real(), status: oneOf(['Pending', 'Approved', 'Rejected'], false) }, perms: { create: BOTH, update: BOTH, delete: only } },
    holidays: { cols: { date: date(true), name: text(true, 255) }, perms: { create: only, update: only, delete: only } },
    dtr: { cols: { empId: int(true), periodId: text(true, 20), present: int(true), absent: int(true), lateMin: int(), days: { t: 'json', req: false } }, perms: { create: BOTH, update: BOTH, delete: BOTH } },
    allowances: { cols: { name: text(true, 255), monthly: real(true) }, perms: { create: only, update: only, delete: only } },
    empAllow: { cols: { empId: int(true), allowId: int(true) }, perms: { create: BOTH, update: BOTH, delete: BOTH } },
    loans: { cols: { empId: int(true), name: text(true, 255), perPeriod: real(true) }, perms: { create: BOTH, update: BOTH, delete: only } },
    dedTypes: { cols: { name: text(true, 255), kind: oneOf(['pct', 'flat']), value: real(true) }, perms: { create: only, update: only, delete: only } },
    payroll: { cols: {}, perms: {} },
    audit: { cols: {}, perms: {} },
};

export const ALL_COLUMNS = {
    ...Object.fromEntries(Object.entries(TABLES).map(([name, cfg]) => [name, Object.keys(cfg.cols)])),
    leaves: [...Object.keys(TABLES.leaves.cols), 'approvedBy', 'approvedOn', 'remarks'],
    leaveApprovals: ['leaveRequestId', 'approvedByUserId', 'decision', 'dateActedOn', 'remarks'],
    payroll: ['empId', 'periodId', 'monthly', 'basic', 'hazard', 'other', 'gross', 'daysAbsent', 'absentDed', 'lateMin', 'lateDays', 'lateDed', 'items', 'otherDed', 'net', 'status', 'processedBy', 'processedOn'],
    audit: ['ts', 'user', 'action', 'table', 'detail'],
};

export const STATE_ORDER = Object.keys(TABLES);
export const BOOLEAN_COLUMNS = { employees: ['rhu'], eligibility: ['notApplicable'] };
export const JSON_COLUMNS = { dtr: ['days'], payroll: ['items'] };
