import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    ArrowDownUp, BarChart3, Bell, Briefcase, Building2, CalendarCheck, CalendarDays, Check, CheckCircle, CircleAlert, CircleDollarSign, Clock, Copy, Database, Eye, EyeOff, Filter, FolderOpen,
    Info, LayoutDashboard, List, Lock, LogIn, LogOut, PanelLeftClose, PanelLeftOpen, Pencil, ScrollText, Settings, ShieldCheck,
    Plus, Printer, RefreshCw, RotateCcw, Trash2, TriangleAlert, Upload, UserRound, Users, WalletCards, X,
} from 'lucide-react';
import lguLogo from './assets/lgu_logo.png';
import DashboardPage from './components/dashboard/Page';
import EmployeeIdentity from './components/EmployeeIdentity';
import Dialog from './components/ui/Dialog';
import { Alert as ShadAlert, AlertDescription } from './components/ui/alert';
import { Badge as ShadBadge } from './components/ui/badge';
import { Button as ShadButton } from './components/ui/button';
import { Card as ShadCard, CardHeader, CardTitle as ShadCardTitle } from './components/ui/card';
import { Checkbox } from './components/ui/checkbox';
import { Input as ShadInput } from './components/ui/input';
import { Label } from './components/ui/label';
import NotificationContainer from './components/notifications/Container';
import {
    Select as ShadSelect, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from './components/ui/select';
import {
    Table as ShadTable, TableBody, TableHead, TableHeader, TableRow,
} from './components/ui/table';
import { Tabs as ShadTabs, TabsList, TabsTrigger } from './components/ui/tabs';
import { Textarea } from './components/ui/textarea';
import { reportHeadcount, reportAttendance, reportPayroll, holidayLocked, resyncDtrForDate, createPayroll, autoCreatePayrollDrafts, syncPayrollForDtr, missingDtrEmployees, dtrRecordComplete, calcLateDeduction, cscLateDays, compareEmployeesByLastName, dtrCalendar, dtrStatus, dtrTimeTo24, DOC_TYPES, ename, employeeMayUseLeaveType, fd, fm, fm0, fdr, ini, calcLeaveAccrual, isAnnualLeaveType, isPermanentEmployee, NAV, nid, periodById, periods, currentPeriodId, r2, resetIneligibleAnnualLeaveCredits, sgName, sortEmployeesByLastName, summarizeDtrDays, todayISO, workdays, } from './domain';
import { diffAppState, loadAppState, saveAppChanges, updateAppUserRole, supabase } from './data/supabase';
const classes = (...v) => v.filter(Boolean).join(' ');
const moneyFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const personNamePattern = /^[\p{L}\p{M}]+(?:[ .'-][\p{L}\p{M}]+)*\.?$/u;
const middleInitialPattern = /^\p{L}\.?$/u;
const ELIGIBILITY_FILE_BUCKET = 'pamhr-eligibility-files';
const ELIGIBILITY_FILE_MAX_BYTES = 5 * 1024 * 1024;
const ELIGIBILITY_FILE_TYPES = {
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
};
const sanitizePersonName = (event) => {
    event.currentTarget.value = event.currentTarget.value.replace(/[^\p{L}\p{M} .'-]/gu, '');
};
const sanitizeMiddleInitial = (event) => {
    const value = event.currentTarget.value;
    const initial = value.match(/\p{L}/u)?.[0];
    event.currentTarget.value = initial ? `${initial.toUpperCase()}${value.includes('.') ? '.' : ''}` : '';
};
const formatDtrTimeInput = (event) => {
    const input = event.currentTarget;
    const cursor = input.selectionStart ?? input.value.length;
    const raw = input.value.toUpperCase();
    const digitsBeforeCursor = input.value.slice(0, cursor).replace(/\D/g, '').length;
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    const period = raw.match(/[AP]\s*M?/i)?.[0].replace(/\s/g, '') || '';
    const formattedTime = digits.length >= 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
    const formatted = digits.length === 4 && period ? `${formattedTime} ${period}` : formattedTime;
    input.value = formatted;
    const periodIndex = raw.search(/[AP]/i);
    const nextCursor = periodIndex >= 0 && cursor > periodIndex
        ? formatted.length
        : Math.min(formatted.length, digitsBeforeCursor + (digitsBeforeCursor >= 2 ? 1 : 0));
    input.setSelectionRange(nextCursor, nextCursor);
};
const dtrTimeTo12 = (time) => {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time || ''))
        return '';
    const [hour, minute] = time.split(':').map(Number);
    return `${String((hour % 12) || 12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};
const recordLabel = (t) => { const w = String(t || '').replace(/([a-z])([A-Z])/g, '$1 $2').split(' '); return [w[0], ...w.slice(1).map(x => x.toLowerCase())].join(' '); };
const stampFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function getErrorMessage(error, fallback) {
    if (error instanceof Error && error.message)
        return error.message;
    if (error && typeof error === 'object' && typeof error.message === 'string' && error.message)
        return error.message;
    return fallback;
}
function Button({ children, tone = 'default', size = 'normal', className = '', ...props }) {
    const variants = { default: 'outline', primary: 'default', danger: 'destructive', ghost: 'ghost' };
    const label = typeof children === 'string' ? children.trim().toLowerCase() : '';
    const icon = label.startsWith('add') || label.startsWith('new ') ? Plus
        : label.startsWith('record') ? 'record'
            : label.startsWith('edit') || label.startsWith('save') ? Pencil
                : label.startsWith('delete') || label.startsWith('remove') ? Trash2
                    : label.startsWith('review') ? Eye
                        : label.startsWith('approve') ? Check
                            : label.startsWith('reject') ? X
                                : label.startsWith('process') ? List
                                    : label.startsWith('finalize') ? CheckCircle
                                        : label.startsWith('copy') ? Copy
                                            : label.startsWith('print') ? Printer
                                                : label.startsWith('sign out') ? LogOut
                                                : label.startsWith('reset') ? RotateCcw
                                                    : label.startsWith('update') ? RefreshCw
                                                        : label.startsWith('mark') || label.startsWith('confirm') ? Check
                                                            : null;
    const Icon = icon === 'record' ? Pencil : icon;
    return <ShadButton variant={variants[tone]} size={size === 'small' ? 'sm' : 'default'} className={classes('font-semibold', className)} {...props}>{Icon && <Icon aria-hidden="true" className="shrink-0" strokeWidth={1.8} />}{children}</ShadButton>;
}
function Card({ children, className = '' }) {
    return <ShadCard className={classes('min-w-0 overflow-hidden rounded-md border-line bg-card shadow-card', className)}>{children}</ShadCard>;
}
function CardTitle({ children, action }) {
    const titleIcons = {
        'account information': UserRound,
        'change password': Lock,
        'user accounts': Users,
        'role and access': ShieldCheck,
        departments: Briefcase,
        positions: Briefcase,
        holidays: CalendarCheck,
        'salary grades': BarChart3,
        'audit log': ScrollText,
        'data backup': Database,
        data: Database,
        'leave requests': CalendarCheck,
        'leave credits': CalendarCheck,
        'overtime and cto': Clock,
        'payroll register': WalletCards,
        payslip: WalletCards,
        education: Briefcase,
        eligibility: ShieldCheck,
        'work experience': Briefcase,
        'promotion history': BarChart3,
        'employees by department': Users,
        'leave balances': CalendarCheck,
        'attendance by department': Clock,
        'daily attendance records': Clock,
        'payroll by department': WalletCards,
    };
    const Icon = typeof children === 'string' ? titleIcons[children.toLowerCase()] : null;
    return <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 border-b border-line px-5 py-4"><ShadCardTitle className="inline-flex items-center gap-2 text-sm font-bold">{Icon && <Icon aria-hidden="true" className="h-4 w-4 text-brand" />}{children}</ShadCardTitle>{action}</CardHeader>;
}
function Field({ label, name, required, children, className = '' }) {
    return <Label className={classes('grid min-w-0 gap-1.5 text-sm font-medium text-ink', className)}><span>{label}{required && <b className="ml-1 text-danger">*</b>}</span>{children || <Input name={name} required={required} />}</Label>;
}
function Input({ className = '', ...props }) { return <ShadInput {...props} className={className} />; }
function DateInput({ className = '', ...props }) {
    return <span className="relative block w-full">
        <button
            type="button"
            aria-label="Open calendar"
            title="Open calendar"
            className="absolute left-2 top-1/2 z-10 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted hover:text-ink focus:outline-none focus:ring-1 focus:ring-ring"
            onClick={event => {
                const input = event.currentTarget.parentElement?.querySelector('input[type="date"]');
                if (!input)
                    return;
                if (typeof input.showPicker === 'function')
                    input.showPicker();
                else {
                    input.focus();
                    input.click();
                }
            }}
        >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
        </button>
        <Input {...props} type="date" className={classes('date-input pl-10', className)} />
    </span>;
}
const emptySelectValue = '__select_empty__';
function selectItemValue(value) { return String(value ?? '') === '' ? emptySelectValue : String(value); }
function Select({ name, options, value, required, disabled, className = '', onChange, ...props }) {
    const initialValue = value === undefined ? options[0]?.[0] : value;
    return <ShadSelect
        name={name}
        defaultValue={initialValue === undefined ? undefined : selectItemValue(initialValue)}
        required={required}
        disabled={disabled}
        onValueChange={(selected) => onChange?.({ target: { name, value: selected === emptySelectValue ? '' : selected } })}
    >
        <SelectTrigger className={classes('w-full', className)} {...props}><SelectValue /></SelectTrigger>
        <SelectContent>{options.map(([optionValue, label]) => {
            const itemValue = selectItemValue(optionValue);
            return <SelectItem value={itemValue} key={itemValue}>{label}</SelectItem>;
        })}</SelectContent>
    </ShadSelect>;
}
function Table({ headers, children, columns = [] }) {
    return <ShadTable className="border-collapse text-left"><TableHeader><TableRow className="hover:bg-transparent">{headers.map((h, i) => <TableHead className={classes('border-b border-line px-4 py-3', columns[i])} key={i}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{children}</TableBody></ShadTable>;
}
function Empty({ children }) { return <div className="px-5 py-10 text-center text-sm text-muted">{children}</div>; }
function Notice({ children, kind = 'info', action }) {
    const Icon = kind === 'warning' ? TriangleAlert : kind === 'error' ? CircleAlert : Info;
    return <ShadAlert className={classes('notice flex items-start gap-3 rounded border p-3 text-sm', `notice-${kind}`)} role={kind === 'info' ? undefined : 'alert'}><Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3"><AlertDescription className="min-w-0 flex-1">{children}</AlertDescription>{action}</div></ShadAlert>;
}
function Badge({ children }) {
    const tone = children === 'Permanent' ? 'border-blue-300 bg-blue-50 text-blue-900' :
        children === 'Casual' ? 'border-teal-300 bg-teal-50 text-teal-800' :
            ['Job Order', 'COS'].includes(children) ? 'border-violet-300 bg-violet-50 text-violet-800' :
                ['Approved', 'Finalized', 'Active', 'Present'].includes(children) ? 'border-green-300 bg-green-50 text-green-800' :
        ['Pending', 'Processing', 'Late', 'Undertime', 'On Leave', 'Late & Undertime'].includes(children) ? 'border-amber-300 bg-amber-50 text-amber-900' :
            ['Rejected', 'Absent'].includes(children) ? 'border-red-300 bg-red-50 text-red-800' : 'border-slate-300 bg-slate-100 text-slate-700';
    return <ShadBadge variant="outline" className={classes('whitespace-nowrap rounded border px-2 py-0.5 text-xs font-semibold', tone)}>{children}</ShadBadge>;
}
const statVisuals = {
    'Pending requests': [CalendarCheck, 'bg-amber-100 text-amber-700'],
    'Approved requests': [CheckCircle, 'bg-emerald-100 text-emerald-700'],
    'Pending overtime': [Clock, 'bg-amber-100 text-amber-700'],
    'CTO Earned': [Clock, 'bg-blue-100 text-blue-700'],
    'Daily details entered': [CalendarCheck, 'bg-blue-100 text-blue-700'],
    'Summary-only records': [CircleAlert, 'bg-amber-100 text-amber-700'],
    'Days absent': [CircleAlert, 'bg-red-100 text-red-700'],
    Late: [Clock, 'bg-amber-100 text-amber-700'],
    'Missing for payroll': [TriangleAlert, 'bg-red-100 text-red-700'],
    'Total gross': [Briefcase, 'bg-blue-100 text-blue-700'],
    'Total net pay': [WalletCards, 'bg-emerald-100 text-emerald-700'],
    'Total deductions': [CircleAlert, 'bg-red-100 text-red-700'],
};
function Stat({ label, value, hint, children, className = '', icon: ProvidedIcon, iconTone }) {
    const [DefaultIcon, defaultTone] = statVisuals[label] || [];
    const Icon = ProvidedIcon || DefaultIcon;
    const tone = iconTone || defaultTone || 'bg-slate-100 text-slate-600';
    return <Card className={classes('px-5 py-4 shadow-card', className)}>
        <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
                <div className="text-xs font-medium text-muted">{label}</div>
                <div className="mt-1 text-2xl font-bold tracking-tight">{value}</div>
                {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
            </div>
            {Icon && <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${tone}`}><Icon aria-hidden="true" className="h-5 w-5" /></span>}
        </div>
        {children}
    </Card>;
}
function PageTop({ title, subtitle, actions }) {
    const pageIcons = {
        Employees: Users,
        'Employee profile': UserRound,
        'Leave Management': CalendarCheck,
        'Daily time record': Clock,
        Payroll: WalletCards,
        Reports: BarChart3,
        Account: UserRound,
        Settings,
    };
    const Icon = pageIcons[title];
    return <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h1 className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight">{Icon && <Icon aria-hidden="true" className="h-6 w-6 text-brand" />}{title}</h1><p className="mt-1 text-sm text-muted">{subtitle}</p></div><div className="flex flex-wrap gap-2">{actions}</div></div>;
}
function Tabs({ items, value, onChange }) {
    return <ShadTabs value={value} onValueChange={onChange}><TabsList className="mb-5 flex w-full gap-1 overflow-x-auto border-b border-line">{items.map(([id, label]) => <TabsTrigger key={id} value={id} className="whitespace-nowrap">{label}</TabsTrigger>)}</TabsList></ShadTabs>;
}
function PasswordField({ label, name, autoComplete, minLength, visible, onToggle }) {
    const accessibleLabel = label.replace(/\s*\([^)]*\)/, '').toLowerCase();
    return <Field label={label} name={name} required>
        <span className="relative block">
            <Input name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} required className="pr-10" />
            <ShadButton
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`${visible ? 'Hide' : 'Show'} ${accessibleLabel}`}
                aria-pressed={visible}
                onClick={onToggle}
                className="absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2 p-1.5 text-muted hover:text-ink"
            >
                {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </ShadButton>
        </span>
    </Field>;
}
const icons = {
    dashboard: LayoutDashboard,
    employees: Users,
    leave: CalendarCheck,
    dtr: Clock,
    payroll: WalletCards,
    reports: BarChart3,
    account: UserRound,
    settings: Settings,
};
export default function App() {
    const [db, setDb] = useState(null);
    const [user, setUser] = useState(null);
    const [appLoading, setAppLoading] = useState(true);
    const [appError, setAppError] = useState('');
    const [recoverySession, setRecoverySession] = useState(false);
    const recoveryFlowRef = useRef(false);
    const committedDbRef = useRef(null);
    const saveQueueRef = useRef(Promise.resolve());
    const saveRevisionRef = useRef(0);
    const [page, setPage] = useState('dashboard');
    const [collapsed, setCollapsed] = useState(false);
    const [mobileNav, setMobileNav] = useState(false);
    const [employeeId, setEmployeeId] = useState(null);
    const [profileTab, setProfileTab] = useState('info');
    const [query, setQuery] = useState('');
    const [filters, setFilters] = useState({ dept: '', type: '', status: '' });
    const [leaveTab, setLeaveTab] = useState('requests');
    const [leaveFilter, setLeaveFilter] = useState('');
    const [creditEmployee, setCreditEmployee] = useState(3);
    const [leaveRequestEmployeeId, setLeaveRequestEmployeeId] = useState(null);
    const [dtrPeriod, setDtrPeriod] = useState(currentPeriodId);
    const [payPeriod, setPayPeriod] = useState(currentPeriodId);
    const [reportTab, setReportTab] = useState('headcount');
    const [reportPeriod, setReportPeriod] = useState(currentPeriodId);
    const [headcountDepartment, setHeadcountDepartment] = useState('');
    const [headcountSort, setHeadcountSort] = useState('default');
    const [payrollId, setPayrollId] = useState(null);
    const [settingsTab, setSettingsTab] = useState('ref');
    const [modal, setModal] = useState(null);
    const [eligibilityNotApplicable, setEligibilityNotApplicable] = useState(false);
    const [loginError, setLoginError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [passwordVisibility, setPasswordVisibility] = useState({});
    const [roleDrafts, setRoleDrafts] = useState({});
    const [roleSavingId, setRoleSavingId] = useState(null);
    const [recovering, setRecovering] = useState(false);
    const [secret, setSecret] = useState(null);
    const [toasts, setToasts] = useState([]);
    const [preview, setPreview] = useState(null);
    const togglePasswordVisibility = (field) => setPasswordVisibility(visible => ({ ...visible, [field]: !visible[field] }));
    const activeUser = user && db?.users.find(u => u.id === user.id);
    const admins = activeUser?.role === 'Administrator';
    const employees = sortEmployeesByLastName(db?.employees || []);
    const employee = (id) => db.employees.find(e => e.id == id);
    const empName = (id) => ename(employee(id));
    const dedNames = (db?.dedTypes || []).map(t => t.name);
    const dedAmount = (r, name) => r.items.find(i => i.name === name)?.amount ?? 0;
    const loanAmount = (r) => r.items.filter(i => !dedNames.includes(i.name)).reduce((n, i) => n + i.amount, 0);
    const get = (table, id) => db[table]?.find((x) => x.id == id);
    const credits = (id) => db.leaveTypes.map(t => {
        const c = db.credits.find(x => x.empId == id && x.typeId === t.id) || { total: 0, used: 0 };
        const accrualType = isAnnualLeaveType(t.name);
        const eligible = !accrualType || isPermanentEmployee(db, id);
        const validBalanceDate = typeof c.balanceAsOf === 'string' && Number.isFinite(new Date(`${c.balanceAsOf}T00:00:00Z`).getTime());
        const configured = eligible && accrualType && Number.isFinite(c.openingBalance) && validBalanceDate;
        const total = !eligible ? 0 : configured ? calcLeaveAccrual(c.openingBalance, c.balanceAsOf) : c.total;
        const firstDayAfterBalance = configured
            ? new Date(new Date(`${c.balanceAsOf}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10)
            : '';
        const used = !eligible ? 0 : configured
            ? r2(db.leaves.filter(l => l.empId == id && l.typeId === t.id && l.status === 'Approved' && l.end >= firstDayAfterBalance)
                .reduce((sum, l) => sum + workdays(db, l.start > firstDayAfterBalance ? l.start : firstDayAfterBalance, l.end), 0))
            : c.used;
        return { type: t, credit: c, total, used, configured, accrualType, eligible, remaining: r2(total - used) };
    });
    const initializeSession = async (authUser) => {
        setAppLoading(true);
        setAppError('');
        try {
            const state = await loadAppState();
            const profile = state.users.find(account => account.authUserId === authUser.id);
            if (!profile)
                throw new Error('Your Supabase account has no PamHR profile. Ask an Administrator to invite and authorize your account.');
            committedDbRef.current = structuredClone(state);
            setDb(state);
            setUser(profile);
        }
        catch (error) {
            setAppError(error instanceof Error ? error.message : 'Could not load PamHR data.');
        }
        finally {
            setAppLoading(false);
        }
    };
    useEffect(() => {
        let mounted = true;
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_OUT' && mounted) {
                committedDbRef.current = null;
                recoveryFlowRef.current = false;
                setDb(null);
                setUser(null);
                setRecoverySession(false);
                setAppError('');
                setAppLoading(false);
            }
            if (event === 'PASSWORD_RECOVERY' && mounted) {
                recoveryFlowRef.current = true;
                setDb(null);
                setUser(null);
                setRecoverySession(true);
                setRecovering(false);
                setAppLoading(false);
            }
        });
        supabase.auth.getSession().then(({ data, error }) => {
            if (!mounted)
                return;
            if (error) {
                setAppError(error.message);
                setAppLoading(false);
            }
            else if (data.session && !recoveryFlowRef.current)
                void initializeSession(data.session.user);
            else
                setAppLoading(false);
        }).catch(error => {
            if (mounted) {
                setAppError(error instanceof Error ? error.message : 'Could not restore your sign-in session.');
                setAppLoading(false);
            }
        });
        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, []);
    useEffect(() => {
        if (!db || !activeUser || !committedDbRef.current)
            return;
        const snapshot = structuredClone(db);
        const revision = ++saveRevisionRef.current;
        saveQueueRef.current = saveQueueRef.current.then(async () => {
            if (!committedDbRef.current)
                return;
            const changes = diffAppState(committedDbRef.current, snapshot);
            await saveAppChanges(changes);
            committedDbRef.current = snapshot;
        }).catch(async error => {
            notify('Changes not saved', getErrorMessage(error, 'Supabase rejected the change.'), true);
            try {
                const latest = await loadAppState();
                committedDbRef.current = structuredClone(latest);
                if (revision === saveRevisionRef.current)
                    setDb(latest);
            }
            catch (reloadError) {
                setAppError(getErrorMessage(reloadError, 'Could not reload PamHR data after a failed save.'));
            }
        });
    }, [db, activeUser?.id]);
    useEffect(() => {
        if (!db || !activeUser)
            return;
        setDb(old => {
            if (!old)
                return old;
            const copy = structuredClone(old);
            const created = autoCreatePayrollDrafts(copy);
            if (!created)
                return old;
            copy.audit.unshift({
                id: nid(copy.audit),
                ts: new Date().toISOString(),
                user: 'System',
                action: 'Created payroll drafts automatically',
                table: 'Payroll',
                detail: `${created} records created; requires review and finalization`,
            });
            copy.audit = copy.audit.slice(0, 200);
            return copy;
        });
    }, [db === null, activeUser?.id]);
    useEffect(() => {
        const onHash = () => {
            const key = location.hash.slice(1); if (NAV.some(n => n[0] === key)) {
                setPage(key);
                if (key === 'account')
                    setSettingsTab('account');
                else if (key === 'settings')
                    setSettingsTab('ref');
                if (key !== 'employees')
                    setEmployeeId(null);
            }
        };
        window.addEventListener('hashchange', onHash);
        if (NAV.some(n => n[0] === location.hash.slice(1))) {
            const key = location.hash.slice(1);
            setPage(key);
            if (key === 'account')
                setSettingsTab('account');
            else if (key === 'settings')
                setSettingsTab('ref');
        }
        return () => window.removeEventListener('hashchange', onHash);
    }, []);
    const update = (fn) => setDb(old => {
        if (!old)
            return old;
        const copy = structuredClone(old);
        fn(copy);
        return copy;
    });
    const notify = (title, message, error = false) => {
        const id = Date.now() + Math.random();
        setToasts(old => [...old, { id, title, message, role: error ? 'error' : 'success' }]);
        window.setTimeout(() => setToasts(old => old.filter(t => t.id !== id)), 4500);
    };
    const exportBackup = () => {
        if (!onlyAdmin('export a data backup'))
            return;
        const backup = structuredClone(db);
        backup.users = backup.users.map(({ authUserId, ...profile }) => profile);
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `pamhr-backup-${todayISO()}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        notify('Backup downloaded', 'Store it securely; it contains sensitive employee records.');
    };
    const log = (copy, action, table, detail = '') => {
        copy.audit.unshift({ id: nid(copy.audit), ts: new Date().toISOString(), user: activeUser?.username || 'system', action, table, detail });
        copy.audit = copy.audit.slice(0, 200);
    };
    const onlyAdmin = (what) => {
        if (admins)
            return true; notify('Administrator only', `Only an Administrator can ${what}.`, true); return false;
    };
    const changeAccountRole = async (account, nextRole) => {
        if (!onlyAdmin('change account roles'))
            return;
        if (!['Administrator', 'HR Staff'].includes(nextRole))
            return notify('Role not changed', 'Choose a valid user role.', true);
        if (nextRole === account.role)
            return;

        setRoleSavingId(account.id);
        try {
            await saveQueueRef.current;
            const result = await updateAppUserRole(account.id, nextRole);
            if (!result?.profile || Number(result.profile.id) !== account.id)
                throw new Error('The role update returned an invalid profile.');

            const latest = structuredClone(committedDbRef.current || db);
            const target = latest.users.find(profile => profile.id === account.id);
            if (!target)
                throw new Error('The updated user profile could not be found in the loaded data.');
            target.role = result.profile.role;
            if (result.audit) {
                latest.audit = [result.audit, ...latest.audit.filter(entry => entry.id !== result.audit.id)]
                    .sort((a, b) => b.id - a.id)
                    .slice(0, 200);
            }
            committedDbRef.current = structuredClone(latest);
            setDb(latest);
            setRoleDrafts(old => {
                const next = { ...old };
                delete next[account.id];
                return next;
            });
            notify('User role updated', `${account.username} is now ${result.profile.role}.`);
        }
        catch (error) {
            notify('Role not changed', getErrorMessage(error, 'Could not update the user role.'), true);
        }
        finally {
            setRoleSavingId(null);
        }
    };
    const go = (next, tab) => {
        setPage(next);
        setEmployeeId(null);
        setMobileNav(false);
        if (tab)
            setSettingsTab(tab);
        else if (next === 'account')
            setSettingsTab('account');
        else if (next === 'settings')
            setSettingsTab('ref');
        if (location.hash !== `#${next}`)
            location.hash = next;
        window.scrollTo(0, 0);
    };
    const open = (type, id, extra) => {
        setPreview(null);
        if (type === 'leave')
            setLeaveRequestEmployeeId(employees.find(e => e.status === 'Active')?.id ?? employees[0]?.id ?? null);
        if (type === 'eligibility')
            setEligibilityNotApplicable(Boolean(db?.eligibility.some(row => row.empId === id && row.notApplicable)));
        setModal({ type, id, extra });
    };
    const confirm = (action, id) => open('confirm', id, action);
    const showEmployee = (id) => { setEmployeeId(id); setProfileTab('info'); setPage('employees'); window.scrollTo(0, 0); };
    const handleSubmit = async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const f = Object.fromEntries(new FormData(form).entries());
        const submitter = event.nativeEvent.submitter;
        if (submitter?.name)
            f[submitter.name] = submitter.value;
        const type = form.dataset.form || modal?.type;
        const id = modal?.id;
        if (type === 'login') {
            setLoginError('');
            setAppLoading(true);
            try {
                const { data, error } = await supabase.auth.signInWithPassword({
                    email: f.email.trim(),
                    password: f.password,
                });
                if (error)
                    throw error;
                await initializeSession(data.user);
                if (!committedDbRef.current)
                    return;
                const profile = committedDbRef.current.users.find(account => account.authUserId === data.user.id);
                update(copy => {
                    copy.audit.unshift({
                        id: nid(copy.audit),
                        ts: new Date().toISOString(),
                        user: profile.username,
                        action: 'Signed in',
                        table: 'UserAccount',
                        detail: profile.username,
                    });
                    copy.audit = copy.audit.slice(0, 200);
                });
                setSecret(null);
                go('dashboard');
            }
            catch (error) {
                setLoginError(error instanceof Error ? error.message : 'Sign-in failed. Check your email and password.');
                setAppLoading(false);
            }
            return;
        }
        if (type === 'recover') {
            setLoginError('');
            try {
                const redirectTo = `${window.location.origin}${window.location.pathname}`;
                const { error } = await supabase.auth.resetPasswordForEmail(f.email.trim(), { redirectTo });
                if (error)
                    throw error;
                setSecret({ kind: 'reset-sent', email: f.email.trim() });
            }
            catch (error) {
                setLoginError(error instanceof Error ? error.message : 'Could not send the password reset email.');
            }
            return;
        }
        if (type === 'passwordRecovery') {
            if (f.next.length < 8 || f.next !== f.confirm) {
                setLoginError('New passwords must match and be at least 8 characters.');
                return;
            }
            try {
                const { error } = await supabase.auth.updateUser({ password: f.next });
                if (error)
                    throw error;
                const { data, error: sessionError } = await supabase.auth.getSession();
                if (sessionError)
                    throw sessionError;
                if (!data.session)
                    throw new Error('Your password was updated, but the recovery session has expired. Sign in with your new password.');
                recoveryFlowRef.current = false;
                setRecoverySession(false);
                await initializeSession(data.session.user);
                if (committedDbRef.current)
                    go('dashboard');
            }
            catch (error) {
                setLoginError(error instanceof Error ? error.message : 'Could not update your password.');
            }
            return;
        }
        if (type === 'password') {
            if (f.next.length < 8 || f.next !== f.confirm)
                return notify('Password not changed', 'New passwords must match and be at least 8 characters.', true);
            try {
                const { error: verifyError } = await supabase.auth.signInWithPassword({ email: activeUser.email, password: f.current });
                if (verifyError)
                    throw new Error('The current password is incorrect.');
                const { error } = await supabase.auth.updateUser({ password: f.next });
                if (error)
                    throw error;
                form.reset();
                notify('Password updated');
            }
            catch (error) {
                notify('Password not changed', error instanceof Error ? error.message : 'Could not update your password.', true);
            }
            return;
        }
        if (type === 'leaveAccrual') {
            if (!onlyAdmin('configure leave credits'))
                return;
            const target = employee(id);
            if (!target || !isPermanentEmployee(db, id))
                return notify('Leave credits not updated', 'Vacation and Sick Leave credits can only be configured for Permanent employees.', true);
            const openingVl = Number(f.vl), openingSl = Number(f.sl);
            if (!Number.isFinite(openingVl) || openingVl < 0 || !Number.isFinite(openingSl) || openingSl < 0 || !f.balanceAsOf || f.balanceAsOf > todayISO()) {
                return notify('Leave credits not updated', 'Enter valid opening balances and a balance date no later than today.', true);
            }
            update(copy => {
                [[1, openingVl], [2, openingSl]].forEach(([typeId, openingBalance]) => {
                    let credit = copy.credits.find(x => x.empId === id && x.typeId === typeId);
                    if (!credit) {
                        credit = { id: nid(copy.credits), empId: id, typeId, total: 0, used: 0 };
                        copy.credits.push(credit);
                    }
                    credit.openingBalance = openingBalance;
                    credit.balanceAsOf = f.balanceAsOf;
                    credit.total = openingBalance;
                });
                log(copy, 'Configured leave accrual', 'LeaveCredit', `${ename(target)} · as of ${f.balanceAsOf}`);
            });
            setModal(null);
            notify('Leave accrual configured', `${ename(target)}’s VL and SL balances will accrue from the verified opening date.`);
            return;
        }
        if (type === 'employee') {
            const requiredValues = [f.first, f.mi, f.last, f.sex, f.civil, f.birth, f.contact, f.email, f.address, f.deptId, f.posId, f.typeId, f.sgId, f.hired, f.status, f.rhu];
            if (requiredValues.some(value => !String(value ?? '').trim()))
                return notify('Complete all employee fields', 'Every employee field is required.', true);
            if (!personNamePattern.test(f.first.trim()) || !middleInitialPattern.test(f.mi.trim()) || !personNamePattern.test(f.last.trim()))
                return notify('Check the employee name', 'Names may contain letters, spaces, apostrophes, hyphens, and periods. The middle initial must be one letter, optionally followed by a period.', true);
            if (!/^\d{11}$/.test(f.contact))
                return notify('Check the contact number', 'Enter exactly 11 digits.', true);
            const duplicate = employees.some(e => e.id !== id && e.first.toLowerCase() === f.first.trim().toLowerCase() && e.last.toLowerCase() === f.last.trim().toLowerCase() && e.birth === f.birth);
            if (duplicate)
                return notify('Employee already exists', 'An employee with the same name and birthdate is already on file.', true);
            const value = { first: f.first.trim(), mi: f.mi.trim().toUpperCase(), last: f.last.trim(), sex: f.sex, civil: f.civil, birth: f.birth, contact: f.contact, email: f.email, address: f.address.trim(), deptId: +f.deptId, posId: +f.posId, typeId: +f.typeId, sgId: +f.sgId, schedId: 1, hired: f.hired, status: f.status, rhu: f.rhu === 'Yes' };
            update(copy => {
                if (id) {
                    const updatedEmployee = copy.employees.find(e => e.id === id);
                    Object.assign(updatedEmployee, value);
                    resetIneligibleAnnualLeaveCredits(copy, id);
                    log(copy, 'Updated employee', 'Employee', ename(updatedEmployee));
                }
                else {
                    const next = nid(copy.employees), e = { id: next, no: `EMP-${String(Math.max(0, ...copy.employees.map(x => +x.no.slice(4))) + 1).padStart(4, '0')}`, ...value };
                    copy.employees.push(e);
                    DOC_TYPES.forEach(doc => copy.docs.push({ id: nid(copy.docs), empId: next, type: doc, date: null }));
                    copy.leaveTypes.forEach(t => copy.credits.push({ id: nid(copy.credits), empId: next, typeId: t.id, total: isAnnualLeaveType(t.name) ? 0 : t.annual, used: 0 }));
                    resetIneligibleAnnualLeaveCredits(copy, next);
                    if (e.typeId !== 3)
                        copy.empAllow.push({ id: nid(copy.empAllow), empId: next, allowId: 1 });
                    log(copy, 'Added employee', 'Employee', ename(e));
                }
            });
            notify(id ? 'Employee updated' : 'Employee added', id ? ename(employee(id)) : undefined);
            setModal(null);
            return;
        }
        if (type === 'leave') {
            const employeeId = Number(f.empId), leaveTypeId = Number(f.typeId);
            if (!employeeMayUseLeaveType(db, employeeId, leaveTypeId))
                return notify('Leave request not allowed', 'Vacation and Sick Leave requests are available only to Permanent employees.', true);
            if (f.start < todayISO() || f.end < todayISO())
                return notify('Choose valid dates', 'Leave dates cannot be in the past.', true);
            if (f.end < f.start)
                return notify('Check the dates', 'The end date is before the start date.', true);
            const days = workdays(db, f.start, f.end);
            if (!days)
                return notify('No working days', 'The dates fall on weekends or holidays only.', true);
            const credit = credits(employeeId).find(x => x.type.id === leaveTypeId);
            if (!credit)
                return notify('Leave request not allowed', 'Choose a valid leave type and employee.', true);
            if (days > credit.remaining)
                return notify('Not enough leave credits', `${empName(f.empId)} has ${credit.remaining} day(s) of ${credit.type.name} left but asked for ${days}.`, true);
            if (db.leaves.some(l => l.empId == f.empId && l.status !== 'Rejected' && l.start <= f.end && l.end >= f.start))
                return notify('Dates overlap', 'This employee already has a leave request covering some of these dates.', true);
            update(copy => { copy.leaves.push({ id: nid(copy.leaves), empId: employeeId, typeId: leaveTypeId, start: f.start, end: f.end, days, reason: f.reason.trim(), status: 'Pending', filed: todayISO() }); log(copy, 'Filed leave request', 'LeaveRequest', `${empName(employeeId)} ${fdr(f.start, f.end)}`); });
            notify('Leave request added', 'Pending approval. No leave credits deducted.');
            setLeaveTab('requests');
            setModal(null);
            return;
        }
        if (type === 'review') {
            const leave = db.leaves.find(x => x.id === id);
            if (!leave || !f.decision)
                return;
            if (f.decision === 'Approved' && !employeeMayUseLeaveType(db, leave.empId, leave.typeId))
                return notify('Cannot approve', 'Vacation and Sick Leave requests can only be approved for Permanent employees.', true);
            const info = credits(leave.empId).find(x => x.type.id === leave.typeId);
            if (f.decision === 'Approved' && info.remaining < leave.days)
                return notify('Cannot approve', 'Not enough leave credits remain for this request.', true);
            update(copy => {
                const l = copy.leaves.find(x => x.id === id), c = copy.credits.find(x => x.empId === l.empId && x.typeId === l.typeId);
                if (f.decision === 'Approved' && c && !info.configured)
                    c.used = r2(c.used + l.days);
                copy.leaveApprovals.push({
                    id: nid(copy.leaveApprovals), leaveRequestId: l.id, approvedByUserId: activeUser.id,
                    decision: f.decision, dateActedOn: todayISO(), remarks: f.remarks || '',
                });
                l.status = f.decision;
                l.approvedBy = activeUser.name;
                l.approvedOn = todayISO();
                l.remarks = f.remarks || '';
                log(copy, f.decision === 'Approved' ? 'Approved leave request' : 'Rejected leave request', 'LeaveApproval', `${empName(l.empId)} ${fdr(l.start, l.end)}`);
            });
            notify(f.decision === 'Approved' ? 'Leave approved' : 'Leave rejected', f.decision === 'Approved' ? `${leave.days} day(s) deducted from ${get('leaveTypes', leave.typeId).name}.` : 'No credits deducted.');
            setModal(null);
            return;
        }
        if (type === 'overtime') {
            const hours = +f.hours;
            if (!(hours > 0) || hours > 24)
                return notify('Check the hours', 'Overtime hours must be between 0 and 24.', true);
            if (db.overtime.some(o => o.empId == f.empId && o.date === f.date))
                return notify('Overtime already filed', 'This employee already has overtime on that date.', true);
            update(copy => { copy.overtime.push({ id: nid(copy.overtime), empId: +f.empId, date: f.date, hours, cto: r2(hours * 1.25 / 8), status: 'Pending' }); log(copy, 'Filed overtime', 'Overtime', `${empName(f.empId)} ${hours} h`); });
            notify('Overtime added', 'Pending approval. CTO is credited once approved.');
            setLeaveTab('ot');
            setModal(null);
            return;
        }
        if (type === 'dtr') {
            const period = periodById(f.periodId), dtrEmployee = employee(f.empId);
            if (!period || !dtrEmployee)
                return notify('Check the entries', 'Choose a valid employee and pay period.', true);
            if (period.end > todayISO())
                return notify('Period still in progress', `Submit the DTR after ${fd(period.end)}, when all dates in ${period.label} have elapsed.`, true);
            const days = dtrCalendar(db, period).filter(day => day.kind === 'Workday').map(({ date }) => ({
                date,
                status: String(f[`status_${date}`] || ''),
                amIn: dtrTimeTo24(String(f[`amIn_${date}`] || '')),
                amOut: dtrTimeTo24(String(f[`amOut_${date}`] || '')),
                pmIn: dtrTimeTo24(String(f[`pmIn_${date}`] || '')),
                pmOut: dtrTimeTo24(String(f[`pmOut_${date}`] || '')),
            }));
            const summary = summarizeDtrDays(db, dtrEmployee, period, days);
            if (summary.error)
                return notify('Check daily DTR entries', summary.error, true);
            const { days: normalizedDays, present, absent, lateMin } = summary;
            const touched = [f.periodId, id ? db.dtr.find(d => d.id === id)?.periodId : null];
            if (touched.some(pid => pid && db.periodStatus[pid] === 'Finalized'))
                return notify('Period is finalized', 'DTR records cannot be added or changed after payroll is finalized.', true);
            if (!id && db.dtr.some(d => d.empId == f.empId && d.periodId === f.periodId))
                return notify('Record already exists', 'This employee already has a DTR for that period. Use Edit to change it.', true);
            const apply = (copy) => {
                if (id) {
                    Object.assign(copy.dtr.find(d => d.id === id), { present, absent, lateMin, days: normalizedDays });
                    log(copy, 'Updated DTR record', 'DTR', `${empName(+f.empId)} ${period.label}`);
                }
                else {
                    copy.dtr.push({ id: nid(copy.dtr), empId: +f.empId, periodId: f.periodId, present, absent, lateMin, days: normalizedDays });
                    log(copy, 'Added DTR record', 'DTR', `${empName(+f.empId)} ${period.label}`);
                }
                const change = syncPayrollForDtr(copy, +f.empId, f.periodId, activeUser.username);
                if (change)
                    log(copy, change === 'create' ? 'Added payroll record' : 'Recalculated payroll', 'Payroll', `${empName(+f.empId)} ${period.label} (from DTR)`);
                return change;
            };
            const payrollChange = apply(structuredClone(db));
            update(apply);
            setDtrPeriod(f.periodId);
            setPayPeriod(f.periodId);
            const payrollNote = payrollChange === 'create' ? ' Payroll record created.' : payrollChange === 'update' ? ' Payroll recalculated.' : '';
            notify(id ? 'DTR record updated' : 'DTR record added', `${empName(+f.empId)} · ${period.label}.${payrollNote}`);
            setModal(null);
            return;
        }
        if (type === 'payroll') {
            if (db.payroll.some(r => r.empId == f.empId && r.periodId === f.periodId))
                return notify('Payroll record already exists', 'No duplicate was added. Review the existing record for this period.', true);
            if (db.periodStatus[f.periodId] === 'Finalized')
                return notify('Period is finalized', 'Records cannot be added to a finalized period.', true);
            if (!dtrRecordComplete(db, +f.empId, f.periodId))
                return notify('Daily DTR required', 'Complete all daily DTR entries for this employee and period before creating payroll.', true);
            const emp = employee(f.empId), period = periodById(f.periodId), nextPayrollId = nid(db.payroll);
            update(copy => { createPayroll(copy, emp, period, activeUser.username); log(copy, 'Added payroll record', 'Payroll', ename(emp)); });
            setPayPeriod(f.periodId);
            setPayrollId(nextPayrollId);
            setModal(null);
            notify('Payroll record added', `${ename(emp)} · ${period.label} · Processing`);
            return;
        }
        if (type === 'promotion') {
            const emp = employee(id);
            if (+f.posId === emp.posId && +f.sgId === emp.sgId)
                return notify('Nothing to promote', 'Choose a different position or salary grade.', true);
            update(copy => {
                const e = copy.employees.find(x => x.id === id);
                copy.promotions.push({ id: nid(copy.promotions), empId: e.id, date: f.date, oldPos: get('positions', e.posId).title, newPos: get('positions', +f.posId).title, oldSg: sgName(db, e.sgId), newSg: sgName(db, +f.sgId) });
                e.posId = +f.posId;
                e.sgId = +f.sgId;
                log(copy, 'Recorded promotion', 'Promotion', ename(e));
            });
            setProfileTab('promo');
            setModal(null);
            notify('Promotion recorded', `${ename(emp)} · ${get('positions', +f.posId).title}`);
            return;
        }
        if (type === 'addDoc') {
            const name = String(f.name || '').trim();
            if (!name)
                return notify('Document name needed', 'Enter the name of the document.', true);
            if (db.docs.some(d => d.empId === id && d.type.toLowerCase() === name.toLowerCase()) || DOC_TYPES.some(t => t.toLowerCase() === name.toLowerCase()))
                return notify('Document exists', `${name} is already in this 201 file.`, true);
            if (f.date && f.date > todayISO())
                return notify('Check the date', 'The date filed cannot be in the future.', true);
            update(copy => {
                copy.docs.push({ id: nid(copy.docs), empId: id, type: name, date: f.date || null });
                log(copy, 'Added 201 file document', 'Employee201File', name);
            });
            setModal(null);
            notify('Document added', name);
            return;
        }
        if (type === 'eligibility') {
            const notApplicable = f.notApplicable === 'Yes';
            const existing = db.eligibility.filter(row => row.empId === id);
            if (notApplicable) {
                if (existing.some(row => !row.notApplicable))
                    return notify('Eligibility records exist', 'Remove existing eligibility records before marking this employee as having no civil service eligibility.', true);
                if (existing.some(row => row.notApplicable)) {
                    setModal(null);
                    return notify('Already marked', 'This employee is already marked as having no civil service eligibility.');
                }
                update(copy => {
                    copy.eligibility.push({
                        id: nid(copy.eligibility),
                        empId: id,
                        name: 'Not Applicable / No Civil Service Eligibility',
                        rating: null,
                        date: null,
                        place: null,
                        license: null,
                        licenseDate: null,
                        notApplicable: true,
                        documentPath: null,
                        documentName: null,
                        documentMime: null,
                    });
                    log(copy, 'Marked civil service eligibility not applicable', 'Eligibility', empName(id));
                });
                setModal(null);
                notify('Eligibility updated', 'Marked as not applicable.');
                return;
            }
            const eligibilityName = String(f.name || '').trim();
            if (!eligibilityName)
                return notify('Eligibility title required', 'Enter the eligibility title or type.', true);

            const file = form.elements.namedItem('supportingDocument')?.files?.[0];
            let documentPath = null, documentMime = null;
            if (file) {
                const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
                documentMime = ELIGIBILITY_FILE_TYPES[extension];
                if (!documentMime || (file.type && file.type !== documentMime))
                    return notify('Unsupported document', 'Upload a PDF, JPG, or PNG file.', true);
                if (file.size > ELIGIBILITY_FILE_MAX_BYTES)
                    return notify('Document is too large', 'Supporting documents must be 5 MB or smaller.', true);
                const safeFileName = file.name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-120) || 'eligibility-document';
                documentPath = `${id}/${crypto.randomUUID()}-${safeFileName}`;
                const { error } = await supabase.storage.from(ELIGIBILITY_FILE_BUCKET).upload(documentPath, file, {
                    contentType: documentMime,
                    upsert: false,
                });
                if (error)
                    return notify('Document upload failed', error.message, true);
            }

            const newRow = {
                empId: id,
                name: eligibilityName,
                rating: String(f.rating || '').trim() || null,
                date: f.date || null,
                place: String(f.place || '').trim() || null,
                license: String(f.license || '').trim() || null,
                licenseDate: f.licenseDate || null,
                notApplicable: false,
                documentPath,
                documentName: file?.name || null,
                documentMime,
            };
            update(copy => {
                const notApplicableRow = copy.eligibility.find(row => row.empId === id && row.notApplicable);
                if (notApplicableRow)
                    Object.assign(notApplicableRow, newRow);
                else
                    copy.eligibility.push({ id: nid(copy.eligibility), ...newRow });
                log(copy, 'Added civil service eligibility', 'Eligibility', `${empName(id)} · ${newRow.name}`);
            });
            setModal(null);
            notify('Eligibility added', newRow.name);
            return;
        }
        if (['education', 'experience'].includes(type || '')) {
            if (type === 'experience' && f.to < f.from)
                return notify('Check the dates', 'The end date is before the start date.', true);
            const table = type === 'education' ? 'education' : 'experience';
            update(copy => {
                const row = type === 'education' ? { empId: id, level: f.level, school: f.school, course: f.course || '—', year: f.year || '—' } :
                    { empId: id, agency: f.agency, position: f.position, from: f.from, to: f.to };
                copy[table].push({ id: nid(copy[table]), ...row });
                log(copy, `Added ${table}`, table, f.school || f.name || f.agency);
            });
            setModal(null);
            notify(`${type} added`);
            return;
        }
        if (type === 'holiday') {
            if (!onlyAdmin('manage holidays'))
                return;
            const name = f.name.trim();
            if (db.holidays.some(h => h.date === f.date))
                return notify('Holiday exists', `${fd(f.date)} is already listed as ${db.holidays.find(h => h.date === f.date).name}.`, true);
            if (holidayLocked(db, f.date))
                return notify('Period is finalized', 'A holiday cannot be added to a finalized payroll period, because it would change its working days.', true);
            update(copy => {
                copy.holidays.push({ id: nid(copy.holidays), date: f.date, name });
                resyncDtrForDate(copy, f.date);
                log(copy, 'Added holiday', 'Holiday', `${name}, ${f.date}`);
            });
            setModal(null);
            notify('Holiday added', `${name}, ${fd(f.date)}. Recorded DTR days for that period were updated. Process payroll again if it was already processed.`);
            return;
        }
        if (type === 'department' || type === 'position') {
            if (type === 'department' && db.departments.some(d => d.name.toLowerCase() === f.name.trim().toLowerCase()))
                return notify('Department exists', 'That department is already listed.', true);
            update(copy => {
                if (type === 'department')
                    copy.departments.push({ id: nid(copy.departments), name: f.name.trim() });
                else
                    copy.positions.push({ id: nid(copy.positions), title: f.title.trim(), item: f.item.trim() });
                log(copy, type === 'department' ? 'Added department' : 'Added position', type === 'department' ? 'Department' : 'Position', f.name || f.title);
            });
            setModal(null);
            notify(`${type} added`);
            return;
        }
    };
    const doAction = async (action, id) => {
        if (action === 'deleteEmployee') {
            if (!onlyAdmin('delete an employee'))
                return;
            const e = employee(id);
            if (!e)
                return;
            if (db.payroll.some(r => r.empId === e.id && db.periodStatus[r.periodId] === 'Finalized')) {
                setModal(null);
                notify('Employee has finalized payroll', 'Records in a finalized period cannot be removed. Set the employee to Inactive instead.', true);
                return;
            }
            const eligibilityPaths = db.eligibility
                .filter(row => row.empId === e.id && row.documentPath)
                .map(row => row.documentPath);
            if (eligibilityPaths.length) {
                const { error } = await supabase.storage.from(ELIGIBILITY_FILE_BUCKET).remove(eligibilityPaths);
                if (error)
                    return notify('Could not remove eligibility documents', error.message, true);
            }
            update(copy => {
                const leaveIds = new Set(copy.leaves.filter(l => l.empId === e.id).map(l => l.id));
                copy.leaveApprovals = copy.leaveApprovals.filter(approval => !leaveIds.has(approval.leaveRequestId));
                ['docs', 'education', 'eligibility', 'experience', 'promotions', 'leaves', 'overtime', 'dtr', 'payroll', 'credits', 'empAllow', 'loans'].forEach(t => copy[t] = copy[t].filter((r) => r.empId !== e.id));
                copy.employees = copy.employees.filter(x => x.id !== e.id);
                log(copy, 'Deleted employee', 'Employee', ename(e));
            });
            setEmployeeId(null);
            setModal(null);
            notify('Employee deleted', ename(e));
            return;
        }
        if (action === 'deleteLeave') {
            if (!onlyAdmin('remove records'))
                return;
            const l = db.leaves.find(x => x.id === id);
            if (!l)
                return;
            const info = credits(l.empId).find(x => x.type.id === l.typeId);
            update(copy => {
                if (l.status === 'Approved') {
                    const c = copy.credits.find(x => x.empId === l.empId && x.typeId === l.typeId);
                    if (c && !info.configured)
                        c.used = r2(Math.max(0, c.used - l.days));
                }
                copy.leaveApprovals = copy.leaveApprovals.filter(approval => approval.leaveRequestId !== l.id);
                copy.leaves = copy.leaves.filter(x => x.id !== id);
                log(copy, 'Removed leave request', 'LeaveRequest', empName(l.empId));
            });
            setModal(null);
            notify('Leave request removed', l.status === 'Approved' ? 'Credits were returned.' : 'No leave credits were deducted.');
            return;
        }
        if (action === 'deleteDtr') {
            if (!onlyAdmin('remove records'))
                return;
            const d = db.dtr.find(x => x.id === id);
            if (db.periodStatus[d.periodId] === 'Finalized') {
                setModal(null);
                notify('Period is finalized', 'DTR records cannot be removed after payroll is finalized.', true);
                return;
            }
            const label = periodById(d.periodId)?.label ?? '';
            const apply = (copy) => {
                copy.dtr = copy.dtr.filter(x => x.id !== id);
                log(copy, 'Removed DTR record', 'DTR', `${empName(d.empId)} ${label}`);
                const change = syncPayrollForDtr(copy, d.empId, d.periodId, activeUser.username);
                if (change === 'remove')
                    log(copy, 'Removed payroll record', 'Payroll', `${empName(d.empId)} ${label} (DTR removed)`);
                return change;
            };
            const payrollChange = apply(structuredClone(db));
            update(apply);
            setModal(null);
            notify('DTR record removed', `${empName(d.empId)} · ${label}.${payrollChange === 'remove' ? ' Their Processing payroll record was removed too.' : ''}`);
            return;
        }
        if (action === 'deletePayroll') {
            if (!onlyAdmin('remove a payroll record'))
                return;
            const r = db.payroll.find(x => x.id === id);
            if (db.periodStatus[r.periodId] === 'Finalized') {
                setModal(null);
                notify('Period is finalized', 'Records in a finalized period cannot be removed.', true);
                return;
            }
            update(copy => { copy.payroll = copy.payroll.filter(x => x.id !== id); log(copy, 'Removed payroll record', 'Payroll', empName(r.empId)); });
            setPayrollId(null);
            setModal(null);
            notify('Payroll record removed');
            return;
        }
        if (action === 'removeRecord') {
            if (!onlyAdmin('remove records'))
                return;
            const table = modal?.extra || '', row = db[table]?.find((x) => x.id === id);
            if (table === 'eligibility' && row?.documentPath) {
                const { error } = await supabase.storage.from(ELIGIBILITY_FILE_BUCKET).remove([row.documentPath]);
                if (error)
                    return notify('Could not remove supporting document', error.message, true);
            }
            if (row)
                update(copy => { copy[table] = copy[table].filter((x) => x.id !== id); log(copy, 'Removed record', table); });
            setModal(null);
            notify('Record removed');
            return;
        }
        if (action === 'approveOt' || action === 'rejectOt') {
            const o = db.overtime.find(x => x.id === id);
            if (!o)
                return;
            update(copy => {
                const item = copy.overtime.find(x => x.id === id);
                if (action === 'approveOt') {
                    item.status = 'Approved';
                    const c = copy.credits.find(x => x.empId === item.empId && x.typeId === 4);
                    c.total = r2(c.total + item.cto);
                }
                else
                    copy.overtime = copy.overtime.filter(x => x.id !== id);
                log(copy, action === 'approveOt' ? 'Approved overtime' : 'Rejected overtime', 'Overtime', empName(o.empId));
            });
            notify(action === 'approveOt' ? 'Overtime approved' : 'Overtime rejected', action === 'approveOt' ? `${o.cto.toFixed(2)} day(s) of CTO added.` : 'No CTO credited.');
            return;
        }
        if (action === 'doc') {
            update(copy => { let d = copy.docs.find(x => x.empId === id && x.type === modal?.extra); if (!d) { d = { id: nid(copy.docs), empId: id, type: modal?.extra, date: null }; copy.docs.push(d); } d.date = d.date ? null : todayISO(); log(copy, d.date ? 'Filed document' : 'Marked document missing', 'Employee201File', d.type); });
            setModal(null);
            notify('Document updated');
            return;
        }
        if (action === 'process') {
            const p = periodById(payPeriod);
            if (db.periodStatus[p.id] === 'Finalized')
                return notify('Period is finalized', 'Open a different period to process.', true);
            const missingDtr = missingDtrEmployees(db, p.id);
            if (missingDtr.length)
                return notify('DTR incomplete', `${missingDtr.length} active employee(s) still need complete daily DTR details for ${p.label}.`, true);
            const todo = employees.filter(e => e.status === 'Active' && !db.payroll.some(r => r.empId === e.id && r.periodId === p.id));
            if (!todo.length)
                return notify('Nothing to process', 'Every active employee already has a record for this period.', true);
            update(copy => { todo.forEach(e => createPayroll(copy, e, p, activeUser.username)); log(copy, 'Processed payroll', 'Payroll', `${p.label} · ${todo.length} records`); });
            notify('Payroll processed', `${todo.length} record(s) added as Processing for ${p.label}.`);
            return;
        }
        if (action === 'finalize') {
            if (!onlyAdmin('finalize payroll'))
                return;
            const p = periodById(payPeriod), rows = db.payroll.filter(r => r.periodId === p.id);
            const missingDtr = missingDtrEmployees(db, p.id);
            if (missingDtr.length)
                return notify('DTR incomplete', `${missingDtr.length} active employee(s) still need complete daily DTR details before payroll can be finalized.`, true);
            const missingPayroll = employees.filter(e => e.status === 'Active'
                && !rows.some(r => r.empId === e.id));
            if (missingPayroll.length || rows.some(r => !dtrRecordComplete(db, r.empId, p.id)))
                return notify('Payroll incomplete', 'Every active employee needs a payroll record, and each payroll record must have complete daily DTR details before finalization.', true);
            if (!rows.length)
                return notify('No records', 'Process payroll before finalizing.', true);
            update(copy => { copy.payroll.filter(r => r.periodId === p.id).forEach(r => r.status = 'Finalized'); copy.periodStatus[p.id] = 'Finalized'; log(copy, 'Finalized payroll', 'PayrollPeriod', p.label); });
            setModal(null);
            notify('Period finalized', p.label);
            return;
        }
        if (action === 'csv') {
            const rows = db.payroll.filter(r => r.periodId === payPeriod);
            const text = [['Employee', 'Basic pay', 'Hazard pay', 'Allowances', 'Gross', 'Absent deduction', 'Late deduction', ...dedNames, 'Loans', 'Net pay', 'Status'], ...rows.map(r => [empName(r.empId), r.basic, r.hazard, r.other, r.gross, r.absentDed, r.lateDed ?? 0, ...dedNames.map(n => dedAmount(r, n)), loanAmount(r), r.net, r.status])].map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
            navigator.clipboard?.writeText(text).then(() => notify('CSV copied', 'Payroll register copied to the clipboard.')).catch(() => notify('Clipboard unavailable', 'Please allow clipboard access.', true));
            return;
        }
        if (action === 'logout') {
            try {
                await saveQueueRef.current;
                if (committedDbRef.current && db)
                    await saveAppChanges(diffAppState(committedDbRef.current, db));
                const { error } = await supabase.auth.signOut();
                if (error)
                    throw error;
            }
            catch (error) {
                notify('Could not sign out', error instanceof Error ? error.message : 'The request failed.', true);
                return;
            }
            setModal(null);
            go('dashboard');
        }
    };
    const downloadEligibilityDocument = async (row) => {
        try {
            const { data, error } = await supabase.storage.from(ELIGIBILITY_FILE_BUCKET).download(row.documentPath);
            if (error)
                return notify('Could not download supporting document', error.message, true);
            const url = URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = url;
            link.download = row.documentName || 'eligibility-document';
            document.body.append(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch (error) {
            notify('Could not download supporting document', getErrorMessage(error, 'The request failed.'), true);
        }
    };
    const employeeOptions = (includeInactive = true) => employees.filter(e => includeInactive || e.status !== 'Inactive').map(e => [e.id, ename(e)]);
    const tableRow = (children, key, onClick) => <tr key={key} onClick={onClick} className={classes('group border-b border-line last:border-0 hover:bg-row-hover', onClick && 'cursor-pointer')}>{children}</tr>;
    const numCell = 'whitespace-nowrap text-right tabular-nums';
    const cell = (children, className = '') =><td className={classes('px-4 py-3 align-middle', className)}>{children}</td>;
    const rowActions = (...children) => <div className="flex items-center gap-1.5">{children.map((child, i) => <span key={i}>{child}</span>)}</div>;
    const dashboard = () => {
        const active = employees.filter(e => e.status === 'Active').length, pending = db.leaves.filter(l => l.status === 'Pending');
        const genderCounts = employees.reduce((counts, employee) => {
            if (employee.status === 'Active' && (employee.sex === 'Male' || employee.sex === 'Female'))
                counts[employee.sex] += 1;
            return counts;
        }, { Male: 0, Female: 0 });
        const workforceCounts = db.types.map((type, index) => ({
            id: type.id,
            label: type.name,
            count: employees.filter(e => e.status === 'Active' && String(e.typeId) === String(type.id)).length,
            color: ['#2563eb', '#38bdf8', '#f59e0b', '#8b5cf6', '#14b8a6', '#f43f5e'][index % 6],
        }));
        const periodDtr = db.dtr.filter(d => d.periodId === payPeriod && employees.some(e => e.id === d.empId && e.status === 'Active')
            && dtrRecordComplete(db, d.empId, d.periodId));
        const statusCounts = { Present: 0, Late: 0, Absent: 0 };
        periodDtr.forEach(d => { statusCounts[dtrStatus(d)]++; });
        const period = periodById(payPeriod), payroll = db.payroll.filter(r => r.periodId === payPeriod);
        const stats = [
            { label: 'Active employees', value: active, hint: `${db.departments.length} departments` },
            { label: 'Pending leave requests', value: pending.length, hint: `${db.overtime.filter(o => o.status === 'Pending').length} overtime pending for CTO` },
            { label: `DTR for ${periodById(payPeriod).label}`, value: periodDtr.length, hint: `${Math.max(0, active - periodDtr.length)} active employees missing DTR — payroll draft blocked` },
            { label: `Payroll for ${period.label}`, value: fm0(payroll.reduce((s, r) => s + r.net, 0)), hint: `${payroll.length} records, net pay` },
        ];
        const pendingLeaves = pending.map(leave => ({
            id: leave.id,
            employeeName: empName(leave.empId),
            employee: employee(leave.empId),
            leaveType: get('leaveTypes', leave.typeId).name,
            dateRange: fdr(leave.start, leave.end),
            days: leave.days,
        }));
        const recentActivities = db.audit.slice(0, 6).map(activity => ({
            id: activity.id,
            user: activity.user,
            action: activity.action,
            table: recordLabel(activity.table),
            time: stampFmt.format(new Date(activity.ts)),
        }));

        return <DashboardPage
            userName={activeUser.name}
            userRole={activeUser.role}
            stats={stats}
            attendanceCounts={statusCounts}
            activeEmployees={active}
            genderCounts={genderCounts}
            workforceCounts={workforceCounts}
            pendingLeaves={pendingLeaves}
            recentActivities={recentActivities}
            onViewAllLeave={() => go('leave')}
            onReviewLeave={id => open('review', id)}
            onViewAudit={() => go('settings', 'audit')}
        />;
    };
    const employeeList = () => {
        const list = employees.filter(e => (!query || `${ename(e)}${e.no}`.toLowerCase().includes(query.toLowerCase())) && (!filters.dept || String(e.deptId) === filters.dept) && (!filters.type || String(e.typeId) === filters.type) && (!filters.status || e.status === filters.status));
        return <><PageTop title="Employees" subtitle={`${employees.length} employees`} actions={<Button tone="primary" onClick={() => open('employee')}><Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.8} />Add employee</Button>} />
            <div className="mb-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4"><Input type="search" placeholder="Search name or employee no." aria-label="Search employees" value={query} onChange={(e) => setQuery(e.target.value)} />
                <Select value={filters.dept} onChange={(e) => setFilters({ ...filters, dept: e.target.value })} options={[['', 'Department: All'], ...db.departments.map(d => [d.id, d.name])]} />
                <Select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })} options={[['', 'Type: All'], ...db.types.map(d => [d.id, d.name])]} />
                <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} options={[['', 'Status: All'], ['Active', 'Status: Active'], ['Inactive', 'Status: Inactive']]} />
            </div>
            <Card>{list.length ? <Table headers={['Employee', 'Position', 'Department', 'Type', 'Salary grade', 'Date hired', 'Status', 'Action']}>{list.map(e => {
                const onLeave = db.leaves.some(l => l.empId === e.id && l.status === 'Approved' && l.start <= todayISO() && l.end >= todayISO());
                return tableRow(<>
                    {cell(<EmployeeIdentity employee={e} showNumber />, 'min-w-[220px]')}
                    {cell(get('positions', e.posId)?.title)}
                    {cell(get('departments', e.deptId)?.name)}
                    {cell(get('types', e.typeId)?.name)}
                    {cell(sgName(db, e.sgId), 'whitespace-nowrap')}
                    {cell(fd(e.hired), 'whitespace-nowrap')}
                    {cell(<Badge>{onLeave ? 'On Leave' : e.status}</Badge>)}
                    {cell(rowActions(
                        <Button size="small" aria-label={`Edit ${ename(e)}`} title="Edit employee" onClick={(ev) => { ev.stopPropagation(); open('employee', e.id); }}><Pencil aria-hidden="true" className="h-3.5 w-3.5" />Edit</Button>,
                        admins && <Button size="small" tone="ghost" className="!text-danger" aria-label={`Delete ${ename(e)}`} title="Delete employee" onClick={(ev) => { ev.stopPropagation(); confirm('deleteEmployee', e.id); }}><Trash2 aria-hidden="true" className="h-3.5 w-3.5" />Delete</Button>
                    ))}
                </>, e.id, () => showEmployee(e.id));
            })}</Table> : <Empty>No employees match these filters. Clear the search or add a new employee.</Empty>}</Card>
        </>;
    };
    const profile = () => {
        const e = employee(employeeId);
        if (!e)
            return employeeList();
        const salary = get('salaryGrades', e.sgId), tabItems = [['info', 'Personal info'], ['docs', '201 File'], ['edu', 'Education'], ['elig', 'Eligibility'], ['work', 'Work experience'], ['promo', 'Promotions']];
        const info = (pairs) => <div className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">{pairs.map(([label, value]) => <div key={label}><div className="text-xs text-muted">{label}</div><b className="mt-1 block break-words">{value || '—'}</b></div>)}</div>;
        let body;
        if (profileTab === 'info')
            body = <div className="grid gap-5 xl:grid-cols-2">
                <div className="grid content-start gap-5"><Card><CardTitle><span className="inline-flex items-center gap-2"><UserRound aria-hidden="true" className="h-4 w-4 text-brand" />Personal information</span></CardTitle>{info([['Full name', ename(e)], ['Birthdate', fd(e.birth)], ['Sex', e.sex], ['Civil status', e.civil], ['Contact no.', e.contact], ['Email', e.email], ['Address', e.address]])}</Card>
                    <Card><CardTitle><span className="inline-flex items-center gap-2"><Briefcase aria-hidden="true" className="h-4 w-4 text-brand" />Employment details</span></CardTitle>{info([['Department', get('departments', e.deptId)?.name], ['Position', get('positions', e.posId)?.title], ['Plantilla item no.', get('positions', e.posId)?.item], ['Employment type', get('types', e.typeId)?.name], ['Work schedule', get('schedules', e.schedId)?.name], ['Employment status', e.status], ['RHU Personnel (hazard pay)', e.rhu ? 'Yes' : 'No']])}</Card></div>
                <div className="grid content-start gap-5"><Card><CardTitle action={<Button tone="ghost" size="small" onClick={() => setProfileTab('docs')}>Manage</Button>}><span className="inline-flex items-center gap-2"><FolderOpen aria-hidden="true" className="h-4 w-4 text-brand" />201 File Documents</span></CardTitle>{db.docs.filter(d => d.empId === e.id).map(d => <div className="flex items-center justify-between border-b border-line px-5 py-3 text-sm last:border-0" key={d.type}>{d.type}<Badge>{d.date ? 'On file' : 'Missing'}</Badge></div>)}</Card>
                    <Card><CardTitle action={<Button tone="ghost" size="small" onClick={() => { setCreditEmployee(e.id); go('leave'); }}>View</Button>}><span className="inline-flex items-center gap-2"><CalendarCheck aria-hidden="true" className="h-4 w-4 text-brand" />Leave credits</span></CardTitle>{credits(e.id).map(x => <div className="flex justify-between border-b border-line px-5 py-3 text-sm last:border-0" key={x.type.id}>{x.type.name}<b>{x.eligible ? `${x.remaining} / ${x.credit.total} days` : 'Not eligible'}</b></div>)}</Card></div>
            </div>;
        else if (profileTab === 'docs') {
            const own = db.docs.filter(d => d.empId === e.id);
            const rows = [...DOC_TYPES.map(type => own.find(d => d.type === type) || { type, date: null }), ...own.filter(d => !DOC_TYPES.includes(d.type))];
            body = <Card><CardTitle action={<Button tone="primary" size="small" onClick={() => open('addDoc', e.id)}>Add Document</Button>}><span className="inline-flex items-center gap-2"><FolderOpen aria-hidden="true" className="h-4 w-4 text-brand" />201 File Documents</span></CardTitle><Table headers={['Document', 'Status', 'Date filed', 'Action']}>{rows.map(d => tableRow(<>{cell(d.type)}{cell(<Badge>{d.date ? 'On file' : 'Missing'}</Badge>)}{cell(fd(d.date))}{cell(<span className="inline-flex gap-2"><Button size="small" onClick={() => open('doc', e.id, d.type)}>{d.date ? 'Mark missing' : 'Mark as filed today'}</Button>{admins && !DOC_TYPES.includes(d.type) && <Button size="small" onClick={() => open('removeRecord', d.id, 'docs')}>Remove</Button>}</span>)}</>, d.type))}</Table></Card>;
        }
        else if (profileTab === 'elig') {
            const rows = db.eligibility.filter(row => row.empId === e.id);
            const notApplicableRow = rows.find(row => row.notApplicable);
            body = <Card>
                <CardTitle action={<Button tone="primary" size="small" onClick={() => open('eligibility', e.id)}>Add Another Eligibility</Button>}>Civil Service Eligibility</CardTitle>
                {notApplicableRow
                    ? <div className="flex flex-wrap items-center justify-between gap-3 p-5"><p>Not Applicable / No Civil Service Eligibility</p>{admins && <Button size="small" onClick={() => open('removeRecord', notApplicableRow.id, 'eligibility')}>Remove</Button>}</div>
                    : rows.length
                        ? <Table headers={['Eligibility Title / Type', 'Rating', 'Exam / Conferment Date', 'Place', 'License Number', 'License Validity', 'Supporting Document', 'Action']}>
                            {rows.map(row => tableRow(<>
                                {cell(row.name || '—')}
                                {cell(row.rating || '—')}
                                {cell(fd(row.date))}
                                {cell(row.place || '—')}
                                {cell(row.license || '—')}
                                {cell(fd(row.licenseDate))}
                                {cell(row.documentPath
                                    ? <Button size="small" onClick={() => downloadEligibilityDocument(row)}>Download</Button>
                                    : '—')}
                                {cell(admins && <Button size="small" onClick={() => open('removeRecord', row.id, 'eligibility')}>Remove</Button>)}
                            </>, row.id))}
                        </Table>
                        : <Empty>No civil service eligibility records yet.</Empty>}
            </Card>;
        }
        else if (profileTab === 'edu' || profileTab === 'work') {
            const configs = { edu: ['Education', 'education', ['Level', 'School', 'Course', 'Year graduated'], ['level', 'school', 'course', 'year']], work: ['Work experience', 'experience', ['Agency', 'Position', 'From', 'To'], ['agency', 'position', 'from', 'to']] };
            const [title, tableName, headers, keys] = configs[profileTab], rows = db[tableName].filter((x) => x.empId === e.id);
            body = <Card><CardTitle action={<Button tone="primary" size="small" onClick={() => open(tableName, e.id)}>Add</Button>}>{title}</CardTitle>{rows.length ? <Table headers={[...headers, 'Action']}>{rows.map((r) => tableRow(<>{keys.map((key) => cell(key === 'date' || key === 'from' || key === 'to' ? fd(r[key]) : r[key] || '—', 'whitespace-nowrap'))}{cell(admins && <Button size="small" onClick={() => open('removeRecord', r.id, tableName)}>Remove</Button>)}</>, r.id))}</Table> : <Empty>{`No ${title.toLowerCase()} records yet.`}</Empty>}</Card>;
        }
        else {
            const rows = db.promotions.filter(x => x.empId === e.id).sort((a, b) => b.date.localeCompare(a.date));
            body = <Card><CardTitle action={<Button tone="primary" size="small" onClick={() => open('promotion', e.id)}>Record Promotion</Button>}>Promotion History</CardTitle>{rows.length ? <Table headers={['Date', 'From position', 'To position', 'From grade', 'To grade']}>{rows.map(r => tableRow(<>{cell(fd(r.date))}{cell(r.oldPos)}{cell(r.newPos)}{cell(r.oldSg)}{cell(r.newSg)}</>, r.id))}</Table> : <Empty>No Promotions Recorded.</Empty>}</Card>;
        }
        return <><PageTop title="Employee profile" subtitle={<><ShadButton type="button" variant="link" className="h-auto p-0 text-brand" onClick={() => setEmployeeId(null)}>Employees</ShadButton> › {e.no}</>} actions={<><Button aria-label={`Edit ${ename(e)}`} title="Edit employee" onClick={() => open('employee', e.id)}><Pencil aria-hidden="true" className="h-4 w-4" />Edit</Button><Button tone="primary" onClick={() => open('promotion', e.id)}><Plus aria-hidden="true" className="h-4 w-4" />Record promotion</Button></>} />
            <Card className="mb-5"><div className="flex flex-wrap items-center gap-4 p-5"><span className="avatar h-14 w-14 text-lg">{ini(e)}</span><div className="min-w-[190px] flex-1"><h2 className="text-xl font-bold">{ename(e)}</h2><p className="text-sm text-muted">{get('positions', e.posId)?.title} · {get('departments', e.deptId)?.name}</p><div className="mt-2 flex gap-2"><Badge>{e.status}</Badge><Badge>{get('types', e.typeId)?.name}</Badge>{e.rhu && <Badge>RHU Personnel · Hazard Pay</Badge>}</div></div><div className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-4"><div><small className="block text-muted">Employee no.</small><b>{e.no}</b></div><div><small className="block text-muted">Date hired</small><b>{fd(e.hired)}</b></div><div><small className="block text-muted">Salary grade</small><b>{sgName(db, e.sgId)}</b></div><div><small className="block text-muted">Monthly rate</small><b>{fm(salary?.rate || 0)}</b></div></div></div></Card>
            <Tabs items={tabItems} value={profileTab} onChange={setProfileTab} />{body}
        </>;
    };
    const leavePage = () => {
        const pending = db.leaves.filter(l => l.status === 'Pending').length, approved = db.leaves.filter(l => l.status === 'Approved');
        const cto = db.overtime.filter(o => o.status === 'Approved').reduce((s, o) => s + o.cto, 0);
        const chosen = employee(creditEmployee) || employees[0];
        const employeeCredits = chosen ? credits(chosen.id) : [];
        const creditsBlock = !chosen ? <Card><CardTitle>Leave credits</CardTitle><Empty>Add an Employee first to see Leave Credits.</Empty></Card> : <Card><CardTitle action={admins && isPermanentEmployee(db, chosen.id) && <Button size="small" onClick={() => open('leaveAccrual', chosen.id)}>Configure VL / SL</Button>}>Leave Credits</CardTitle><div className="p-4"><Select value={chosen.id} onChange={(e) => setCreditEmployee(+e.target.value)} options={employeeOptions()} /></div><div className="border-b border-line px-5 pb-3"><Notice kind="warning">Vacation and Sick Leave are available only to Permanent employees. Eligible employees accrue at 1.25 days per completed month after a verified opening balance date.</Notice></div>{employeeCredits.map(x => <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm" key={x.type.id}><span>{x.type.name}{x.accrualType && x.eligible && <small className="ml-2 text-muted">{x.configured ? `as of ${fd(x.credit.balanceAsOf)}` : 'Not configured'}</small>}</span><b>{x.eligible ? `${x.total} / ${x.used}` : 'Not eligible'}</b></div>)}<div className="flex justify-between border-t border-line px-5 py-3 text-sm"><b>Total Remaining</b><b>{r2(employeeCredits.reduce((s, x) => s + x.remaining, 0))} Days</b></div></Card>;
        const requests = db.leaves.filter(l => !leaveFilter || l.status === leaveFilter).sort((a, b) => b.start.localeCompare(a.start));
        const overtime = db.overtime.slice().sort((a, b) => b.date.localeCompare(a.date));
        return <><PageTop title="Leave Management" subtitle="Leave requests, approvals, leave credits and overtime (CTO)" actions={<><Button onClick={() => open('overtime')}>Add Overtime</Button><Button tone="primary" onClick={() => open('leave')}>New Leave Request</Button></>} />
            <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Pending requests" value={pending} hint="Awaiting approval" /><Stat label="Approved requests" value={approved.length} hint={`${r2(approved.reduce((s, l) => s + l.days, 0))} days total`} /><Stat label="Pending overtime" value={db.overtime.filter(o => o.status === 'Pending').length} hint="For CTO approval" /><Stat label="CTO Earned" value={`${r2(cto)} d`} hint="From approved overtime" /></div>
            <Tabs items={[
                ['requests', <span className="inline-flex items-center gap-2"><CalendarCheck aria-hidden="true" className="h-4 w-4" />Leave requests</span>],
                ['ot', <span className="inline-flex items-center gap-2"><Clock aria-hidden="true" className="h-4 w-4" />Overtime and CTO</span>],
            ]} value={leaveTab} onChange={setLeaveTab} />
            {leaveTab === 'requests' ? <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]"><Card><CardTitle action={<Select value={leaveFilter} onChange={(e) => setLeaveFilter(e.target.value)} options={[['', 'All statuses'], ['Pending', 'Pending'], ['Approved', 'Approved'], ['Rejected', 'Rejected']]} />}>Leave Requests</CardTitle>{requests.length ? <Table headers={['Employee', 'Leave type', 'Dates', 'Days', 'Reason', 'Status', 'Action']}>{requests.map(l => tableRow(<>{cell(<EmployeeIdentity employee={employee(l.empId)} />)}{cell(get('leaveTypes', l.typeId)?.name)}{cell(fdr(l.start, l.end))}{cell(l.days)}{cell(l.reason)}{cell(<Badge>{l.status}</Badge>)}{cell(rowActions(l.status === 'Pending' ? <Button size="small" onClick={() => open('review', l.id)}>Review</Button> : null, <Button size="small" onClick={() => open('leaveApprovalHistory', l.id)}>History</Button>, admins && <Button size="small" onClick={() => confirm('deleteLeave', l.id)}>Remove</Button>))}</>, l.id))}</Table> : <Empty>No Leave Requests. Use New Leave Request to file one.</Empty>}</Card>{creditsBlock}</div> :
                <Card><CardTitle action={<Button tone="primary" size="small" onClick={() => open('overtime')}>Add Overtime</Button>}>Overtime and CTO</CardTitle><p className="px-5 py-3 text-sm text-muted">Overtime is paid back as Compensatory Time-Off, not cash. Sample rule: 1 hour of overtime earns 1.25 hours of CTO (÷ 8 hours per day).</p>{overtime.length ? <Table headers={['Employee', 'Date', 'Hours', 'CTO earned (days)', 'Status', 'Action']}>{overtime.map(o => tableRow(<>{cell(<EmployeeIdentity employee={employee(o.empId)} />)}{cell(fd(o.date))}{cell(o.hours)}{cell(o.cto.toFixed(2))}{cell(<Badge>{o.status}</Badge>)}{cell(o.status === 'Pending' ? rowActions(<Button size="small" onClick={() => doAction('approveOt', o.id)}>Approve</Button>, <Button size="small" onClick={() => doAction('rejectOt', o.id)}>Reject</Button>) : null)}</>, o.id))}</Table> : <Empty>No overtime filed yet.</Empty>}</Card>}
        </>;
    };
    const dtrPage = () => {
        const period = periodById(dtrPeriod) || periods()[0], workingDays = workdays(db, period.start, period.end);
        const rows = employees.filter(e => e.status === 'Active').map(e => ({ e, record: db.dtr.find(d => d.empId === e.id && d.periodId === period.id) }));
        const recorded = rows.filter(r => r.record), absentTotal = recorded.reduce((n, r) => n + r.record.absent, 0), lateTotal = recorded.reduce((n, r) => n + r.record.lateMin, 0);
        const dailyComplete = recorded.filter(r => (r.record.days || []).length === workingDays).length;
        const summaryOnly = recorded.length - dailyComplete;
        const payrollMissing = missingDtrEmployees(db, period.id).length;
        const lateText = (m) => m ? `${Math.floor(m / 60)} h ${m % 60} m` : '—';
        const periodOpen = period.end > todayISO();
        const periodLocked = db.periodStatus[period.id] === 'Finalized';
        const disableActions = periodOpen || periodLocked;
        return <><PageTop title="Daily time record" subtitle="Enter employees’ daily time entries after each 15-day period" actions={<Button tone="primary" disabled={disableActions} onClick={() => open('dtr')}>Add DTR</Button>} />
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2"><span className="inline-flex items-center gap-2 text-sm text-muted"><CalendarDays aria-hidden="true" className="h-4 w-4" />Pay period</span><Select aria-label="DTR pay period" className="sm:w-auto sm:min-w-[280px]" value={period.id} onChange={(ev) => setDtrPeriod(ev.target.value)} options={periods().map(p => [p.id, `Period: ${p.label}`])} /><span className="text-sm text-muted">Working Days: <b className="text-ink">{workingDays}</b></span></div>
            {periodOpen && <div className="mb-5"><Notice>This 15-day period is still in progress. Enter DTRs after {fd(period.end)} so each scheduled workday can be recorded.</Notice></div>}
            {periodLocked && <div className="mb-5"><Notice kind="warning">This payroll period is finalized. Its DTR records are locked.</Notice></div>}
            <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><Stat label="Daily details entered" value={`${dailyComplete} of ${recorded.length}`} hint="Summary-only records need conversion" /><Stat label="Summary-only records" value={summaryOnly} hint="No dates or clock times saved" /><Stat label="Days absent" value={absentTotal} hint="Deducted in payroll" /><Stat label="Late" value={lateText(lateTotal)} hint="Deducted using the CSC table" /><Stat label="Missing for payroll" value={payrollMissing} hint="Complete daily DTR before processing" /></div>
            <Card><CardTitle>Daily attendance records</CardTitle><Table headers={['Employee', 'Days Present', 'Days Absent', 'Late', 'Late (days)', 'Daily detail', 'Status', 'Action']}>{rows.map(({ e, record }) => {
                const hasDetails = Boolean(record?.days?.length === workingDays);
                return tableRow(<>{cell(<EmployeeIdentity employee={e} />, 'min-w-[180px]')}{cell(record ? record.present : '—')}{cell(record ? record.absent : '—')}{cell(record ? lateText(record.lateMin) : '—')}{cell(record ? cscLateDays(record.lateMin).toFixed(3) : '—')}{cell(record ? hasDetails ? `${record.days.length} workdays` : 'Summary only' : '—')}{cell(<Badge>{dtrStatus(record)}</Badge>)}{cell(record ? rowActions(<Button size="small" disabled={disableActions} onClick={() => open('dtr', record.id)}>Edit DTR</Button>, admins && <Button size="small" disabled={disableActions} onClick={() => confirm('deleteDtr', record.id)}>Remove</Button>) : <Button size="small" disabled={disableActions} onClick={() => open('dtr', undefined, { empId: e.id })}>Enter DTR</Button>)}</>, e.id);
            })}</Table></Card>
        </>;
    };
    const payrollPage = () => {
        const period = periodById(payPeriod) || periods()[0], records = db.payroll.filter(r => r.periodId === period.id).sort((a, b) => compareEmployeesByLastName(employee(a.empId), employee(b.empId)));
        const missingDtr = missingDtrEmployees(db, period.id);
        const missingPayroll = employees.filter(e => e.status === 'Active' && !records.some(r => r.empId === e.id));
        const payrollWithoutDtr = records.filter(r => !dtrRecordComplete(db, r.empId, period.id));
        const incomplete = missingDtr.length > 0 || missingPayroll.length > 0 || payrollWithoutDtr.length > 0;
        const status = db.periodStatus[period.id] || (records.length ? 'Processing' : 'No records');
        const sum = (k) => records.reduce((s, r) => s + (r[k] ?? 0), 0), selected = records.find(r => r.id === payrollId) || records[0];
        const selectedEmployee = selected && employee(selected.empId);
        const money = (n) => moneyFmt.format(n);
        const payslipRows = selected ? [
            { label: `Basic Pay (${sgName(db, selectedEmployee?.sgId)}, half-month)`, value: fm(selected.basic) },
            { label: 'Hazard Pay (RHU)', value: fm(selected.hazard) },
            { label: 'Other allowances', value: fm(selected.other) },
            { label: 'Gross pay', value: fm(selected.gross), className: 'font-bold' },
            { label: `Absent deduction (${selected.daysAbsent} days)`, value: `−${fm(selected.absentDed)}`, valueClassName: 'text-red-600' },
            { label: `Late deduction (${(selected.lateDays ?? 0).toFixed(3)} day)`, value: `−${fm(selected.lateDed ?? 0)}`, valueClassName: 'text-red-600' },
            ...selected.items.map(item => ({ label: item.name, value: `−${fm(item.amount)}`, valueClassName: 'text-red-600' })),
            {
                label: 'Total Deductions',
                value: `−${fm(selected.absentDed + (selected.lateDed ?? 0) + (selected.otherDed ?? selected.items.reduce((sum, item) => sum + item.amount, 0)))}`,
                className: 'font-bold',
                valueClassName: 'text-red-600',
            },
            { label: 'Net-Take-Home Pay', value: fm(selected.net), className: 'font-bold', valueClassName: 'text-emerald-700' },
            { label: 'Processed by', value: `${selected.processedBy} · ${fd(selected.processedOn)}` },
        ] : [];
        const printRows = records.map(r => {
            const emp = employee(r.empId), dtr = db.dtr.find(d => d.empId === r.empId && d.periodId === period.id);
            return { r, name: ename(emp), dept: get('departments', emp?.deptId)?.name ?? '—', rate: r.monthly / 22, days: dtr ? dtr.present : null };
        });
        const total = (fn) => printRows.reduce((n, row) => n + fn(row.r), 0);
        const printSheet = createPortal(<div className="print-sheet">
            <div className="print-head"><img src={lguLogo} alt="" /><div><b>LGU Pamplona, Camarines Sur</b><span>Municipal Human Resource Office</span></div></div>
            <h1>PAYROLL</h1>
            <p className="print-period">For the period {period.label}</p>
            <table><thead><tr><th>No.</th><th>Full Name</th><th>Assigned Department</th><th>Rate Per Day</th><th>Days Worked</th><th>Gross Pay</th><th>Absent</th><th>Late</th>{dedNames.map(n => <th key={n}>{n}</th>)}<th>Loans</th><th>Net Pay</th></tr></thead>
                <tbody>{printRows.map(({ r, name, dept, rate, days }, i) => <tr key={r.id}><td>{i + 1}</td><td className="left">{name}</td><td className="left">{dept}</td><td>{money(rate)}</td><td>{days ?? '—'}</td><td>{money(r.gross)}</td><td>{r.absentDed ? money(r.absentDed) : '—'}</td><td>{r.lateDed ? money(r.lateDed) : '—'}</td>{dedNames.map(n => <td key={n}>{dedAmount(r, n) ? money(dedAmount(r, n)) : '—'}</td>)}<td>{loanAmount(r) ? money(loanAmount(r)) : '—'}</td><td><b>{money(r.net)}</b></td></tr>)}</tbody>
                <tfoot><tr><td colSpan={5} className="left">TOTAL ({printRows.length} Employees)</td><td>{money(total(r => r.gross))}</td><td>{money(total(r => r.absentDed))}</td><td>{money(total(r => r.lateDed ?? 0))}</td>{dedNames.map(n => <td key={n}>{money(total(r => dedAmount(r, n)))}</td>)}<td>{money(total(loanAmount))}</td><td>{money(total(r => r.net))}</td></tr></tfoot></table>
            <div className="print-sign">{['Prepared by (HR)', 'Checked by (Accounting)', 'Approved by'].map(label => <div key={label}><span className="line" />{label}</div>)}</div>
            <p className="print-date">Printed {fd(todayISO())}</p>
        </div>, document.getElementById('print-root'));
        return <><PageTop title="Payroll" subtitle="Semi-monthly payroll for active employees" actions={<><Button onClick={() => window.print()}>Print</Button><Button onClick={() => doAction('csv')}>Copy as CSV</Button><Button onClick={() => open('payroll')}>Add Record</Button><Button tone="primary" disabled={missingDtr.length > 0} title={missingDtr.length ? 'Complete DTR for all active employees before processing' : undefined} onClick={() => doAction('process')}>Process Payroll</Button><span className="mx-1 hidden w-px self-stretch bg-line lg:block" aria-hidden="true" /><Button disabled={incomplete} title={incomplete ? 'Complete DTR and payroll records for all active employees before finalizing' : undefined} onClick={() => onlyAdmin('finalize payroll') && (records.length ? confirm('finalize') : doAction('finalize'))}>Finalize Period</Button></>} />
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2"><Select className="sm:w-auto sm:min-w-[280px]" value={period.id} onChange={(ev) => setPayPeriod(ev.target.value)} options={periods().map(p => [p.id, `Period: ${p.label}`])} /><span className="flex items-center gap-2 text-sm text-muted">Status <Badge>{status}</Badge></span></div>
            {missingDtr.length > 0 && <div className="mb-5"><Notice kind="warning" action={<Button size="small" onClick={() => { setDtrPeriod(period.id); go('dtr'); }}>Review DTRs</Button>}>{missingDtr.length} active employee(s) are missing a complete daily DTR for this period. Complete all daily entries before processing or finalizing payroll.</Notice></div>}
            {missingDtr.length === 0 && missingPayroll.length > 0 && <div className="mb-5"><Notice kind="info">{missingPayroll.length} active employee(s) do not have a payroll draft yet. Process payroll to generate the missing drafts for review.</Notice></div>}
            {payrollWithoutDtr.length > 0 && <div className="mb-5"><Notice kind="error" action={<Button size="small" onClick={() => { if (payrollWithoutDtr[0]) setPayrollId(payrollWithoutDtr[0].id); document.getElementById('payroll-register')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>View Records</Button>}>{payrollWithoutDtr.length} payroll record(s) are missing complete daily DTR details and must be corrected before finalization.</Notice></div>}
            <div className="mb-5 grid gap-4 sm:grid-cols-2"><Stat label="Total gross" value={fm0(sum('gross'))} hint={`${records.length} employees`} /><Stat label="Total net pay" value={fm0(sum('net'))} hint="After deductions" /><Stat className="sm:col-span-2" label="Total deductions" value={fm0(sum('absentDed') + sum('lateDed') + sum('otherDed'))} hint="Absences, late, GSIS, PhilHealth, Pag-IBIG, loans"><div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-3 text-sm sm:grid-cols-4 lg:grid-cols-7">{[['Absent', sum('absentDed')], ['Late', sum('lateDed')], ...dedNames.map(n => [n, records.reduce((t, r) => t + dedAmount(r, n), 0)]), ['Loans', records.reduce((t, r) => t + loanAmount(r), 0)]].map(([label, value]) => <div key={label}><div className="text-xs text-muted">{label}</div><b className="tabular-nums">{value ? `−${fm(value)}` : '—'}</b></div>)}<div><div className="text-xs text-muted">Hazard (in gross)</div><b className="tabular-nums">{fm(sum('hazard'))}</b></div></div></Stat></div>
            <div id="payroll-register" className="grid gap-5 2xl:grid-cols-[minmax(0,1.8fr)_minmax(340px,1fr)]"><Card><CardTitle>Payroll Register</CardTitle>{records.length ? <Table columns={['sticky left-0 z-10', ...Array(dedNames.length + 8).fill('text-right')]} headers={['Employee', 'Basic pay', 'Hazard pay', 'Allowances', 'Gross', 'Absent deduction', 'Late deduction', ...dedNames, 'Loans', 'Net pay', 'Status']}>{records.map(r => tableRow(<>{cell(<EmployeeIdentity employee={employee(r.empId)} />, 'sticky left-0 z-10 min-w-[180px] whitespace-nowrap bg-card group-hover:bg-row-hover')}{cell(fm(r.basic), numCell)}{cell(r.hazard ? fm(r.hazard) : '—', numCell)}{cell(fm(r.other), numCell)}{cell(fm(r.gross), numCell)}{cell(r.absentDed ? `−${fm(r.absentDed)}` : '0.00', numCell)}{cell(r.lateDed ? `−${fm(r.lateDed)}` : '0.00', numCell)}{dedNames.map(n => <Fragment key={n}>{cell(dedAmount(r, n) ? `−${fm(dedAmount(r, n))}` : '—', numCell)}</Fragment>)}{cell(loanAmount(r) ? `−${fm(loanAmount(r))}` : '—', numCell)}{cell(<b>{fm(r.net)}</b>, numCell)}{cell(<Badge>{r.status}</Badge>)}</>, r.id, () => setPayrollId(r.id)))}</Table> : <Empty>No payroll records for this period yet. Process payroll to compute Active Employees.</Empty>}</Card>
                {selected ? <Card><CardTitle action={admins ? <Button size="small" onClick={() => confirm('deletePayroll', selected.id)}>Remove</Button> : undefined}><span className="inline-flex flex-wrap items-center gap-2">Payslip · <EmployeeIdentity employee={selectedEmployee} /></span></CardTitle>
                    {payslipRows.map(({ label, value, className = '', valueClassName = '' }, i) => <div className={classes('flex justify-between gap-3 border-t border-line px-5 py-3 text-sm', className)} key={i}><span>{label}</span><b className={valueClassName}>{value}</b></div>)}
                </Card> : <Card><Empty>Select a payroll record to see its payslip.</Empty></Card>}
            </div>
            {printSheet}
        </>;
    };
    const reportsPage = () => {
        const period = periodById(reportPeriod) || periods()[0];
        const lateText = (m) => `${Math.floor(m / 60)} h ${m % 60} m`;
        const periodic = reportTab === 'attendance' || reportTab === 'payroll';
        const headcountData = reportTab === 'headcount' ? reportHeadcount(db) : null;
        let report, reportMetrics = [];
        if (headcountData) {
            const filteredRows = headcountData.rows
                .filter(row => !headcountDepartment || row.dept === headcountDepartment)
                .sort((a, b) => {
                    if (headcountSort === 'active')
                        return b.active - a.active || a.dept.localeCompare(b.dept);
                    if (headcountSort === 'rate')
                        return b.avgRate - a.avgRate || a.dept.localeCompare(b.dept);
                    return a.dept.localeCompare(b.dept);
                });
            const filteredTotal = headcountDepartment ? filteredRows[0] : null;
            report = {
                title: 'Employees by department',
                note: 'Active and inactive employees with the average monthly rate of the active ones.',
                headers: ['Department', 'Active', 'Inactive', 'Total', 'Average monthly rate'],
                rows: filteredRows.map(r => [r.dept, r.active, r.inactive, r.total, fm(r.avgRate)]),
                foot: filteredTotal
                    ? [filteredTotal.dept, filteredTotal.active, filteredTotal.inactive, filteredTotal.total, fm(filteredTotal.avgRate)]
                    : headcountDepartment
                        ? null
                        : ['Total / Average', headcountData.totals.active, headcountData.totals.inactive, headcountData.totals.total, fm(headcountData.totals.avgRate)],
            };
            reportMetrics = [
                { label: 'Total Active Employees', value: headcountData.totals.active, hint: <Badge>Active</Badge>, icon: Users, iconTone: 'bg-blue-50 text-blue-700' },
                { label: 'Inactive Employees', value: headcountData.totals.inactive, hint: <Badge>Inactive</Badge>, icon: CircleAlert, iconTone: 'bg-slate-100 text-slate-600' },
                { label: 'Reporting Departments', value: headcountData.rows.length, icon: Building2, iconTone: 'bg-slate-100 text-slate-600' },
                { label: 'Overall Average Monthly Rate', value: fm(headcountData.totals.avgRate), icon: CircleDollarSign, iconTone: 'bg-slate-100 text-slate-600' },
            ];
        }
        else if (reportTab === 'leave') {
            const active = employees.filter(e => e.status === 'Active');
            const leaveCredits = active.flatMap(e => credits(e.id)).filter(credit => credit.eligible);
            const pendingRequests = db.leaves.filter(leave => leave.status === 'Pending').length;
            reportMetrics = [
                { label: 'Active Employees', value: active.length, icon: Users, iconTone: 'bg-blue-50 text-blue-700' },
                { label: 'Eligible for VL / SL', value: active.filter(e => isPermanentEmployee(db, e.id)).length, icon: CheckCircle, iconTone: 'bg-emerald-100 text-emerald-700' },
                { label: 'Pending Requests', value: pendingRequests, icon: CalendarCheck, iconTone: 'bg-amber-100 text-amber-700' },
                { label: 'Remaining Leave Days', value: r2(leaveCredits.reduce((sum, credit) => sum + credit.remaining, 0)), icon: CalendarCheck, iconTone: 'bg-blue-100 text-blue-700' },
            ];
            const rows = active.map(e => [ename(e), get('departments', e.deptId)?.name ?? 'No department', ...credits(e.id).map(c => c.accrualType && !c.eligible ? 'Not eligible' : c.accrualType && !c.configured ? 'Not set' : c.remaining)]);
            report = { title: 'Leave balances', note: '"Not eligible" indicates the employee is not Permanent; "Not set" means an eligible employee’s verified opening balance has not been entered.', headers: ['Employee', 'Department', ...db.leaveTypes.map(t => t.name)], rows };
        }
        else if (reportTab === 'attendance') {
            const { rows, totals } = reportAttendance(db, period.id);
            reportMetrics = [
                { label: 'Active Employees', value: totals.employees, icon: Users, iconTone: 'bg-blue-50 text-blue-700' },
                { label: 'DTR Recorded', value: totals.recorded, icon: CheckCircle, iconTone: 'bg-emerald-100 text-emerald-700' },
                { label: 'Days Absent', value: totals.absent, icon: CircleAlert, iconTone: 'bg-red-100 text-red-700' },
                { label: 'Late', value: lateText(totals.lateMin), icon: Clock, iconTone: 'bg-amber-100 text-amber-700' },
            ];
            report = { title: 'Attendance by department', note: `Daily time records for ${period.label}.`, headers: ['Department', 'Active employees', 'DTR recorded', 'Days present', 'Days absent', 'Late'], rows: rows.map(r => [r.dept, r.employees, r.recorded, r.present, r.absent, lateText(r.lateMin)]), foot: ['All departments', totals.employees, totals.recorded, totals.present, totals.absent, lateText(totals.lateMin)] };
        }
        else {
            const { rows, totals } = reportPayroll(db, period.id);
            reportMetrics = [
                { label: 'Payroll Records', value: totals.employees, icon: Users, iconTone: 'bg-blue-50 text-blue-700' },
                { label: 'Total Gross', value: fm(totals.gross), icon: Briefcase, iconTone: 'bg-blue-100 text-blue-700' },
                { label: 'Total Deductions', value: fm(totals.deductions), icon: CircleAlert, iconTone: 'bg-red-100 text-red-700' },
                { label: 'Total Net Pay', value: fm(totals.net), icon: WalletCards, iconTone: 'bg-emerald-100 text-emerald-700' },
            ];
            report = { title: 'Payroll by department', note: `Processed payroll for ${period.label}.`, headers: ['Department', 'Employees', 'Gross pay', 'Deductions', 'Net pay'], rows: rows.map(r => [r.dept, r.employees, fm(r.gross), fm(r.deductions), fm(r.net)]), foot: ['All departments', totals.employees, fm(totals.gross), fm(totals.deductions), fm(totals.net)] };
        }
        const tableHeaders = headcountData
            ? [
                'Department',
                <span className="inline-flex items-center gap-1">Active <ArrowDownUp aria-hidden="true" className="h-3.5 w-3.5 text-muted" /></span>,
                <span className="inline-flex items-center gap-1">Inactive <ArrowDownUp aria-hidden="true" className="h-3.5 w-3.5 text-muted" /></span>,
                <span className="inline-flex items-center gap-1">Total <ArrowDownUp aria-hidden="true" className="h-3.5 w-3.5 text-muted" /></span>,
                <span className="inline-flex items-center gap-1">Average monthly rate <ArrowDownUp aria-hidden="true" className="h-3.5 w-3.5 text-muted" /></span>,
            ]
            : report.headers;
        const copyReport = () => {
            const q = (v) => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
            const text = [report.headers, ...report.rows, ...(report.foot ? [report.foot] : [])].map(r => r.map(q).join(',')).join('\n');
            navigator.clipboard?.writeText(text).then(() => notify('CSV copied', `${report.title} copied to the clipboard.`)).catch(() => notify('Clipboard unavailable', 'Please allow clipboard access.', true));
        };
        const printSheet = createPortal(<div className="print-sheet print-report">
            <div className="print-head"><img src={lguLogo} alt="" /><div><b>LGU Pamplona, Camarines Sur</b><span>Municipal Human Resource Office</span></div></div>
            <h1>{report.title.toUpperCase()}</h1>
            {periodic && <p className="print-period">For the period {period.label}</p>}
            <table><thead><tr>{report.headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{report.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td className={j === 0 ? 'left' : ''} key={j}>{c}</td>)}</tr>)}</tbody>
                {report.foot && <tfoot><tr>{report.foot.map((c, j) => <td className={j === 0 ? 'left' : ''} key={j}>{c}</td>)}</tr></tfoot>}</table>
            <p className="print-date">Printed {fd(todayISO())}</p>
        </div>, document.getElementById('print-root'));
        return <><PageTop title="Reports" subtitle="Summaries across employees, departments, leave, attendance and payroll" actions={<><Button onClick={() => window.print()}>Print</Button><Button onClick={copyReport}>Copy as CSV</Button></>} />
            <Tabs items={[
                ['headcount', <span className="inline-flex items-center gap-2"><Users aria-hidden="true" className="h-4 w-4" />Headcount</span>],
                ['leave', <span className="inline-flex items-center gap-2"><FolderOpen aria-hidden="true" className="h-4 w-4" />Leave balances</span>],
                ['attendance', <span className="inline-flex items-center gap-2"><Clock aria-hidden="true" className="h-4 w-4" />Attendance</span>],
                ['payroll', <span className="inline-flex items-center gap-2"><WalletCards aria-hidden="true" className="h-4 w-4" />Payroll</span>],
            ]} value={reportTab} onChange={setReportTab} />
            {reportMetrics.length > 0 && <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {reportMetrics.map(metric => <Stat {...metric} key={metric.label} />)}
            </div>}
            {periodic && <div className="mb-4 flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-2 text-sm text-muted"><CalendarDays aria-hidden="true" className="h-4 w-4" />Pay period</span><Select aria-label="Report pay period" className="sm:w-auto sm:min-w-[280px]" value={period.id} onChange={(ev) => setReportPeriod(ev.target.value)} options={periods().map(p => [p.id, `Period: ${p.label}`])} /></div>}
            <Card>
                <CardTitle action={headcountData && <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2"><Filter aria-hidden="true" className="h-4 w-4 text-muted" /><Select aria-label="Filter by department" className="sm:w-auto sm:min-w-[180px]" value={headcountDepartment} onChange={event => setHeadcountDepartment(event.target.value)} options={[['', 'All Departments'], ...headcountData.rows.map(row => [row.dept, row.dept])]} /></div>
                    <div className="flex items-center gap-2"><ArrowDownUp aria-hidden="true" className="h-4 w-4 text-muted" /><Select aria-label="Sort departments" className="sm:w-auto sm:min-w-[170px]" value={headcountSort} onChange={event => setHeadcountSort(event.target.value)} options={ [['default', 'Default'], ['department', 'Department A–Z'], ['active', 'Active employees'], ['rate', 'Average monthly rate']] } /></div>
                </div>}>{report.title}</CardTitle>
                <p className="px-5 py-3 text-sm text-muted">{report.note}</p>
                {report.rows.length ? <Table headers={tableHeaders}>{report.rows.map((r, i) => tableRow(<>{r.map((c, j) => cell(c))}</>, i))}{report.foot && tableRow(<>{report.foot.map((c, j) => cell(<b>{c}</b>))}</>, 'total')}</Table> : <Empty>{periodic ? 'No records for this period yet.' : 'No employees yet. Add employees to see this report.'}</Empty>}
            </Card>
            {printSheet}
        </>;
    };
    const accountSettings = () => <>
        <div className="grid gap-5 xl:grid-cols-2">
            <Card><CardTitle>Account information</CardTitle><div className="grid gap-4 p-5 sm:grid-cols-2">{[['Display name', activeUser.name], ['Username', activeUser.username], ['Email', activeUser.email], ['Role', activeUser.role], ['Access scope', 'All departments'], ['Last sign-in', activeUser.lastLogin ? new Date(activeUser.lastLogin).toLocaleString('en-US') : 'This session']].map(([key, value]) => <div key={key}><small className="block text-muted">{key}</small><b>{value || '—'}</b></div>)}</div></Card>
            <Card>
                <CardTitle>Change password</CardTitle>
                <form onSubmit={handleSubmit} data-form="password" className="grid gap-3 p-5">
                    <PasswordField label="Current password" name="current" autoComplete="current-password" visible={Boolean(passwordVisibility.current)} onToggle={() => togglePasswordVisibility('current')} />
                    <PasswordField label="New password (8+ characters)" name="next" autoComplete="new-password" minLength={8} visible={Boolean(passwordVisibility.next)} onToggle={() => togglePasswordVisibility('next')} />
                    <PasswordField label="Confirm new password" name="confirm" autoComplete="new-password" visible={Boolean(passwordVisibility.confirm)} onToggle={() => togglePasswordVisibility('confirm')} />
                    <Button tone="primary" type="submit" className="justify-self-start">Update password</Button>
                </form>
            </Card>
        </div>
        {admins && <Card className="mt-5"><CardTitle>User accounts</CardTitle><div className="p-5"><Notice>Invite users in Supabase Dashboard. Change roles here; each change is added to the Audit Log.</Notice></div>{db.users.map(account => {
            const selectedRole = roleDrafts[account.id] ?? account.role;
            return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm" key={account.id}>
                <span><b>{account.username}</b> <small className="text-muted">{account.email}</small> <Badge>{account.role === 'Administrator' ? 'HR Admin' : account.role}</Badge></span>
                <div className="flex flex-wrap items-center gap-2">
                    <ShadSelect
                        value={selectedRole}
                        onValueChange={role => setRoleDrafts(old => {
                            const next = { ...old };
                            if (role === account.role)
                                delete next[account.id];
                            else
                                next[account.id] = role;
                            return next;
                        })}
                        disabled={roleSavingId !== null}
                    >
                        <SelectTrigger className="min-w-[140px]" aria-label={`Role for ${account.username}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="Administrator">HR Admin</SelectItem>
                            <SelectItem value="HR Staff">HR Staff</SelectItem>
                        </SelectContent>
                    </ShadSelect>
                    <Button
                        size="small"
                        tone="primary"
                        disabled={roleSavingId !== null || selectedRole === account.role}
                        onClick={() => void changeAccountRole(account, selectedRole)}
                    >
                        {roleSavingId === account.id ? 'Saving role...' : 'Save role'}
                    </Button>
                </div>
            </div>;
        })}</Card>}
        <Card className="mt-5"><CardTitle>Role and access</CardTitle><Table headers={['Module', 'Administrator', 'HR Staff']}><>{[['Employees & 201 files', 'Manage', 'Add and edit; cannot delete'], ['Leave management', 'Approve', 'Approve; cannot delete'], ['Daily time record', 'Manage', 'Manage; cannot delete'], ['Payroll', 'Process, finalize, remove', 'Process only; cannot delete'], ['Reference data and audit log', 'Manage', 'View; cannot delete']].map((row, i) => tableRow(<>{cell(row[0])}{cell(<Badge>{row[1]}</Badge>)}{cell(<Badge>{row[2]}</Badge>)}</>, i))}</></Table></Card>
    </>;
    const accountPage = () => {
        return <><PageTop title="Account" subtitle="Your profile, password and user access" actions={<Button onClick={() => confirm('logout')}>Sign out</Button>} />
            {accountSettings()}
        </>;
    };
    const settingsPage = () => {
        const accountView = page === 'account';
        const tabs = accountView ? [] : [
            ['ref', <span className="inline-flex items-center gap-2"><Database aria-hidden="true" className="h-4 w-4" />Reference data</span>],
            ['audit', <span className="inline-flex items-center gap-2"><ScrollText aria-hidden="true" className="h-4 w-4" />Audit log</span>],
            ['data', <span className="inline-flex items-center gap-2"><Database aria-hidden="true" className="h-4 w-4" />Data</span>],
        ];
        return <><PageTop title={accountView ? 'Account' : 'Settings'} subtitle={accountView ? 'Profile, password and account access' : 'Reference data, audit log and backups'} actions={<Button onClick={() => confirm('logout')}>Sign out</Button>} />{tabs.length > 0 && <Tabs items={tabs} value={settingsTab} onChange={setSettingsTab} />}
            {(accountView || settingsTab === 'account') && accountSettings()}
            {!accountView && settingsTab === 'ref' && <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
                <Card><CardTitle action={admins && <Button size="small" tone="primary" onClick={() => open('department')}>Add</Button>}>Departments</CardTitle>{db.departments.map(d => <div className="flex justify-between border-t border-line px-5 py-3 text-sm" key={d.id}>{d.name}{admins && <Button size="small" onClick={() => open('removeRef', d.id, 'departments')}>Remove</Button>}</div>)}</Card>
                <Card><CardTitle action={admins && <Button size="small" tone="primary" onClick={() => open('position')}>Add</Button>}>Positions</CardTitle>{db.positions.map(d => <div className="flex justify-between gap-3 border-t border-line px-5 py-3 text-sm" key={d.id}><span>{d.title} <small className="text-muted">{d.item}</small></span>{admins && <Button size="small" onClick={() => open('removeRef', d.id, 'positions')}>Remove</Button>}</div>)}</Card>
                <Card><CardTitle action={admins && <Button size="small" tone="primary" onClick={() => open('holiday')}>Add</Button>}>Holidays</CardTitle>{db.holidays.length ? [...db.holidays].sort((a, b) => a.date.localeCompare(b.date)).map(h => <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm" key={h.id}><span>{h.name} <small className="text-muted">{fd(h.date)}</small></span>{admins && <Button size="small" onClick={() => open('removeHoliday', h.id)}>Remove</Button>}</div>) : <Empty>No holidays yet. Add the national and local holidays so working days are counted correctly.</Empty>}</Card>
                <Card><CardTitle>Salary grades</CardTitle>{db.salaryGrades.map(s => <div className="flex justify-between border-t border-line px-5 py-3 text-sm" key={s.id}><span>SG-{s.grade} · Step {s.step}</span><b>{fm(s.rate)}</b></div>)}</Card>
            </div>}
            {!accountView && settingsTab === 'audit' && <Card><CardTitle>Audit log</CardTitle>{db.audit.length ? <Table headers={['Time', 'User', 'Action', 'Record', 'Detail']}>{db.audit.map(a => tableRow(<>{cell(stampFmt.format(new Date(a.ts)))}{cell(a.user)}{cell(a.action)}{cell(recordLabel(a.table))}{cell(a.detail || '')}</>, a.id))}</Table> : <Empty>No activity recorded yet.</Empty>}</Card>}
            {!accountView && settingsTab === 'data' && <div className="grid gap-5">
                <Card><CardTitle>Data backup</CardTitle><div className="grid max-w-2xl gap-4 p-5">
                    <Notice kind="warning">Backups contain sensitive employee records in an unencrypted JSON file. Store them only in a secure, access-controlled location. Passwords and authentication credentials are not included.</Notice>
                    <p className="text-sm text-muted">Restore is not available in the direct Supabase version. Keep a separate database backup before production changes.</p>
                    {admins ? <Button className="justify-self-start" onClick={exportBackup}>Download backup</Button> : <p className="text-sm text-muted">Backups are available to Administrators only.</p>}
                </div></Card>
            </div>}
        </>;
    };
    const renderModal = () => {
        if (!modal)
            return null;
        if (modal.type === 'confirm') {
            const titleMap = { deleteEmployee: 'Delete employee?', deleteLeave: 'Remove leave request?', deleteDtr: 'Remove DTR record?', deletePayroll: 'Remove payroll record?', finalize: 'Finalize this pay period?', logout: 'Sign out?' };
            const warning = { deleteEmployee: 'This permanently removes the employee and their 201 file, leave, DTR and payroll records. This action cannot be undone.', deleteLeave: 'This permanently removes the leave request. Approved leave credits are returned.', deleteDtr: 'This permanently removes the daily entries and period totals. Payroll deductions may change.', deletePayroll: 'This permanently removes the payroll record and payslip for this period.', finalize: `Finalizing ${periodById(payPeriod).label} locks its payroll. Records can no longer be added, processed or removed for this period.`, logout: 'You will need to sign in again to continue using the system.' };
            const entity = modal.id ? employee(modal.id) : null;
            return <Dialog title={titleMap[modal.extra] || 'Confirm action'} subtitle="Review before continuing." onClose={() => setModal(null)}>
                {entity && <div className="surface-muted mb-4 rounded p-4"><EmployeeIdentity employee={entity} /><div className="mt-1 text-sm text-muted">{entity.no}, {get('positions', entity.posId)?.title}</div></div>}
                <Notice kind={modal.extra === 'logout' ? 'info' : 'warning'}>{warning[modal.extra] || 'This action cannot be undone.'}</Notice>
                <div className="mt-5 flex justify-end gap-2"><Button onClick={() => setModal(null)}>Cancel</Button><Button tone={modal.extra === 'logout' ? 'primary' : 'danger'} onClick={() => doAction(modal.extra, modal.id)}>{modal.extra === 'logout' ? 'Sign out' : modal.extra === 'deleteEmployee' ? 'Delete employee' : modal.extra === 'finalize' ? 'Finalize period' : 'Remove'}</Button></div>
            </Dialog>;
        }
        const e = modal.id ? employee(modal.id) : null;
        const options = (values) => values.map(v => [v, v]);
        let title = '', subtitle = '', content = null;
        const form = (type, children, submitLabel) => <form key={`${type}-${modal.id || ''}`} data-form={type} onSubmit={handleSubmit} className="grid gap-4" onChange={type === 'leave' ? event => {
            const f = event.currentTarget;
            const data = new FormData(f);
            const start = String(data.get('start') || ''), end = String(data.get('end') || ''), employeeId = String(data.get('empId') || ''), leaveType = String(data.get('typeId') || '');
            const endInput = f.elements.namedItem('end');
            endInput.min = start > todayISO() ? start : todayISO();
            if (start && end >= start) {
                const count = workdays(db, start, end), credit = credits(employeeId).find(x => String(x.type.id) === leaveType);
                setPreview({ kind: 'leave', count, remaining: credit?.remaining || 0, name: credit?.type.name || '' });
            }
        } : type === 'dtr' ? event => {
            const formElement = event.currentTarget;
            const changedField = event.target;
            if (changedField.name?.startsWith('status_')) {
                const date = changedField.name.slice('status_'.length);
                const isAbsent = changedField.value === 'Absent';
                ['amIn', 'amOut', 'pmIn', 'pmOut'].forEach(fieldName => {
                    const timeField = formElement.querySelector(`[name="${fieldName}_${date}"]`);
                    if (timeField) {
                        timeField.disabled = isAbsent;
                        if (isAbsent)
                            timeField.value = '';
                    }
                });
            }
            const data = new FormData(formElement);
            const period = periodById(String(data.get('periodId') || ''));
            const dtrEmployee = employee(data.get('empId'));
            if (!period || !dtrEmployee)
                return setPreview({ kind: 'dtr', error: 'Choose an employee and pay period.' });
            const days = dtrCalendar(db, period).filter(day => day.kind === 'Workday').map(({ date }) => ({
                date,
                status: String(data.get(`status_${date}`) || ''),
                amIn: dtrTimeTo24(String(data.get(`amIn_${date}`) || '')),
                amOut: dtrTimeTo24(String(data.get(`amOut_${date}`) || '')),
                pmIn: dtrTimeTo24(String(data.get(`pmIn_${date}`) || '')),
                pmOut: dtrTimeTo24(String(data.get(`pmOut_${date}`) || '')),
            }));
            const summary = summarizeDtrDays(db, dtrEmployee, period, days);
            if (summary.error)
                return setPreview({ kind: 'dtr', error: summary.error });
            const monthly = db.salaryGrades.find(salaryGrade => salaryGrade.id === dtrEmployee?.sgId)?.rate ?? 0;
            const lateDays = cscLateDays(summary.lateMin);
            setPreview({ kind: 'dtr', ...summary, lateDays, lateDed: calcLateDeduction(monthly, lateDays), monthly });
        } : undefined}>
            {children}
            <div className="mt-1 flex justify-end gap-2 border-t border-line pt-4"><Button type="button" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" tone="primary">{submitLabel}</Button></div>
        </form>;
        switch (modal.type) {
            case 'leaveApprovalHistory': {
                const leave = db.leaves.find(item => item.id === modal.id);
                if (!leave)
                    return null;
                const history = db.leaveApprovals.filter(item => item.leaveRequestId === leave.id).sort((a, b) => b.id - a.id);
                title = 'Leave approval history';
                subtitle = <span className="inline-flex flex-wrap items-center gap-2"><EmployeeIdentity employee={employee(leave.empId)} /><span>· {get('leaveTypes', leave.typeId)?.name} · {fdr(leave.start, leave.end)}</span></span>;
                content = <>{history.length ? <Table headers={['Decision', 'Acted on', 'Reviewer', 'Remarks']}>{history.map(item => {
                    const reviewer = db.users.find(account => account.id === item.approvedByUserId);
                    return tableRow(<>{cell(<Badge>{item.decision}</Badge>)}{cell(fd(item.dateActedOn))}{cell(reviewer?.name || item.legacyActor || 'Unavailable')}{cell(item.remarks || '—')}</>, item.id);
                })}</Table> : <Empty>No approval decisions have been recorded.</Empty>}<div className="mt-4 flex justify-end"><Button onClick={() => setModal(null)}>Close</Button></div></>;
                break;
            }
            case 'leaveAccrual': {
                const leaveCredits = credits(modal.id);
                const vl = leaveCredits.find(x => x.type.name === 'Vacation Leave')?.credit;
                const sl = leaveCredits.find(x => x.type.name === 'Sick Leave')?.credit;
                title = 'Configure leave accrual';
                subtitle = <span className="inline-flex flex-wrap items-center gap-2"><EmployeeIdentity employee={employee(modal.id)} /><span>· Verified opening balances required</span></span>;
                content = form('leaveAccrual', <>
                    <Notice>Enter HR-verified VL and SL balances as of the selected date. The opening balances must already include approved leave through that date. From then on, the app adds 1.25 days per completed month and deducts approved leave after that date, including the portion of a request that overlaps it. Check service eligibility and any interruptions with HR.</Notice>
                    <Field label="Opening balance date" required><DateInput name="balanceAsOf" max={todayISO()} defaultValue={vl?.balanceAsOf || todayISO()} required /></Field>
                    <div className="grid gap-3 sm:grid-cols-2"><Field label="Vacation Leave opening balance (days)" required><Input name="vl" type="number" min="0" step="0.01" defaultValue={Number.isFinite(vl?.openingBalance) ? vl.openingBalance : ''} required /></Field><Field label="Sick Leave opening balance (days)" required><Input name="sl" type="number" min="0" step="0.01" defaultValue={Number.isFinite(sl?.openingBalance) ? sl.openingBalance : ''} required /></Field></div>
                    <Notice kind="warning">Do not use the current totals as opening balances. The balance must include approved leave through the selected date; the app will deduct later leave from its retained request records.</Notice>
                </>, 'Save balances');
                break;
            }
            case 'employee': {
                title = e ? 'Edit employee' : 'Add employee';
                subtitle = 'Fields marked * are required.';
                const v = e || { first: '', mi: '', last: '', sex: 'Female', civil: 'Single', birth: '', contact: '', email: '', address: 'Pamplona, Camarines Sur', deptId: 1, posId: 1, typeId: 1, sgId: 1, hired: todayISO(), status: 'Active', rhu: false };
                content = form('employee', <>
                    <div className="grid gap-3 sm:grid-cols-3"><Field label="First name" required><Input name="first" defaultValue={v.first} onInput={sanitizePersonName} required /></Field><Field label="Middle initial" required><Input name="mi" maxLength={2} placeholder="A." defaultValue={v.mi} onInput={sanitizeMiddleInitial} required /></Field><Field label="Last name" required><Input name="last" defaultValue={v.last} onInput={sanitizePersonName} required /></Field></div>
                    <div className="grid gap-3 sm:grid-cols-3"><Field label="Sex" required><Select name="sex" value={v.sex} options={options(['Female', 'Male'])} required /></Field><Field label="Civil status" required><Select name="civil" value={v.civil} options={options(['Single', 'Married', 'Widowed', 'Separated'])} required /></Field><Field label="Birthdate" required><DateInput name="birth" defaultValue={v.birth} required /></Field></div>
                    <div className="grid gap-3 sm:grid-cols-2"><Field label="Contact number" required><Input name="contact" type="tel" inputMode="numeric" pattern="[0-9]{11}" maxLength={11} placeholder="09XXXXXXXXX" title="Enter exactly 11 digits." defaultValue={v.contact} onInput={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '').slice(0, 11); }} required /></Field><Field label="Email" required><Input name="email" type="email" placeholder="name@example.com" defaultValue={v.email} required /></Field></div>
                    <Field label="Address" required><Input name="address" defaultValue={v.address} required /></Field>
                    <div className="grid gap-3 sm:grid-cols-2"><Field label="Department" required><Select name="deptId" value={v.deptId} options={db.departments.map(d => [d.id, d.name])} required /></Field><Field label="Position" required><Select name="posId" value={v.posId} options={db.positions.map(d => [d.id, d.title])} required /></Field></div>
                    <div className="grid gap-3 sm:grid-cols-2"><Field label="Employment type" required><Select name="typeId" value={v.typeId} options={db.types.map(d => [d.id, d.name])} required /></Field><Field label="Salary grade" required><Select name="sgId" value={v.sgId} options={db.salaryGrades.map(s => [s.id, `SG-${s.grade} · Step ${s.step}`])} required /></Field></div>
                    <div className="grid gap-3 sm:grid-cols-2"><Field label="Date hired" required><DateInput name="hired" defaultValue={v.hired} required /></Field><Field label="Status" required><Select name="status" value={v.status} options={options(['Active', 'Inactive'])} required /></Field></div>
                    <Field label="Rural Health Unit personnel (receives hazard pay)" required><Select name="rhu" value={v.rhu ? 'Yes' : 'No'} options={options(['Yes', 'No'])} required /></Field>
                </>, e ? 'Save changes' : 'Add employee');
                break;
            }
            case 'leave': {
                const leaveEmployeeOptions = employeeOptions(false);
                const selectedLeaveEmployee = employee(leaveRequestEmployeeId) || employees.find(employee => employee.status === 'Active') || employees[0];
                const availableLeaveTypes = db.leaveTypes
                    .filter(leaveType => employeeMayUseLeaveType(db, selectedLeaveEmployee?.id, leaveType.id))
                    .map(leaveType => [leaveType.id, leaveType.name]);
                title = 'New leave request';
                subtitle = 'Enter the employee’s leave details for approval.';
                content = form('leave', <><Field label="Employee" required><Select name="empId" value={selectedLeaveEmployee?.id} options={leaveEmployeeOptions} onChange={event => { setLeaveRequestEmployeeId(Number(event.target.value)); setPreview(null); }} required /></Field><Field label="Leave type" required><Select key={`leave-types-${selectedLeaveEmployee?.id ?? 'none'}`} name="typeId" options={availableLeaveTypes} required /></Field>{selectedLeaveEmployee && !isPermanentEmployee(db, selectedLeaveEmployee.id) && <Notice kind="warning">Vacation and Sick Leave are available only to Permanent employees.</Notice>}<div className="grid gap-3 sm:grid-cols-2"><Field label="Start date" required><DateInput name="start" min={todayISO()} required /></Field><Field label="End date" required><DateInput name="end" min={todayISO()} required /></Field></div>
                    {preview?.kind === 'leave' ? <Notice kind={preview.count > preview.remaining ? 'warning' : 'info'}><b>{preview.count} working day{preview.count === 1 ? '' : 's'}</b> (weekends and holidays excluded). Remaining {preview.name}: {preview.remaining} days.</Notice> : <Notice>Pick dates to see working days and remaining credits.</Notice>}
                    <Field label="Reason" required><Textarea name="reason" rows={3} required /></Field><Notice>New requests are marked Pending and sent for approval. Leave credits are applied after approval.</Notice></>, 'Add leave request');
                break;
            }
            case 'review': {
                const leave = db.leaves.find(l => l.id === modal.id);
                const annualLeaveAllowed = employeeMayUseLeaveType(db, leave.empId, leave.typeId);
                title = 'Review leave request';
                subtitle = get('leaveTypes', leave.typeId)?.name;
                content = <form data-form="review" onSubmit={handleSubmit} className="grid gap-4"><div className="surface-muted rounded p-4"><EmployeeIdentity employee={employee(leave.empId)} /><p className="mt-1 text-sm text-muted">{fdr(leave.start, leave.end)}</p><div className="mt-3 grid gap-2 text-sm">{[['Leave type', get('leaveTypes', leave.typeId)?.name], ['Number of days', leave.days], ['Reason', leave.reason], ['Remaining credit', `${credits(leave.empId).find(x => x.type.id === leave.typeId)?.remaining} days`]].map(([k, v]) => <div className="flex justify-between gap-3" key={k}><span>{k}</span><b>{v}</b></div>)}</div></div>{!annualLeaveAllowed && isAnnualLeaveType(get('leaveTypes', leave.typeId)?.name) && <Notice kind="warning">This employee is not Permanent, so this Vacation or Sick Leave request cannot be approved. You may reject it to keep the request history accurate.</Notice>}<Field label="Remarks (optional)"><Input name="remarks" /></Field><div className="flex justify-end gap-2 border-t border-line pt-4"><Button type="button" onClick={() => setModal(null)}>Cancel</Button><Button name="decision" value="Rejected" tone="danger">Reject</Button>{annualLeaveAllowed && <Button name="decision" value="Approved" tone="primary">Approve</Button>}</div></form>;
                break;
            }
            case 'overtime':
                title = 'Add overtime';
                subtitle = 'Approved overtime earns compensatory time-off (CTO).';
                content = form('overtime', <><Field label="Employee" required><Select name="empId" options={employeeOptions(false)} value={3} required /></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Date worked" required><DateInput name="date" defaultValue={todayISO()} required /></Field><Field label="Overtime hours" required><Input name="hours" type="number" min=".5" max="24" step=".5" required /></Field></div><Notice>Sample rule: 1 hour of overtime earns 1.25 hours of CTO. Credit is added once approved.</Notice></>, 'Add overtime');
                break;
            case 'dtr': {
                const record = modal.id ? db.dtr.find(d => d.id === modal.id) : null, lateMin = record?.lateMin ?? 0;
                const period = periodById(record?.periodId ?? dtrPeriod) || periods()[0];
                const selectedEmployee = employee(record?.empId ?? modal.extra?.empId ?? 3);
                const calendar = dtrCalendar(db, period);
                const savedDays = new Map((record?.days || []).map(day => [day.date, day]));
                const savedSummary = record?.days?.length && selectedEmployee
                    ? summarizeDtrDays(db, selectedEmployee, period, record.days)
                    : null;
                const currentSummary = preview?.kind === 'dtr' ? (preview.days ? preview : null) : savedSummary;
                const monthly = db.salaryGrades.find(salaryGrade => salaryGrade.id === selectedEmployee?.sgId)?.rate ?? 0;
                const summaryLateDays = currentSummary && !currentSummary.error ? cscLateDays(currentSummary.lateMin) : cscLateDays(lateMin);
                const summaryLateDed = calcLateDeduction(monthly, summaryLateDays);
                title = record ? 'Edit DTR record' : 'Add DTR record';
                subtitle = 'HR enters the employee’s paper DTR for this 15-day period.';
                content = form('dtr', <>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Employee" required>
                            <Select name="empId" options={employeeOptions()} value={record?.empId ?? modal.extra?.empId ?? 3} disabled={!!record} required />
                            {record && <input type="hidden" name="empId" value={record.empId} />}
                        </Field>
                        <Field label="Pay period" required>
                            <Input value={period.label} readOnly aria-label="Pay period" />
                            <input type="hidden" name="periodId" value={period.id} />
                        </Field>
                    </div>
                    {record && !record.days?.length && <Notice kind="warning">This summary-only record currently has {record.present} present days, {record.absent} absent days, and {Math.floor(record.lateMin / 60)} h {record.lateMin % 60} m late. Enter every workday below to replace those totals with dated entries.</Notice>}
                    <Notice>All dates are shown, including weekends. Rest days and holidays are not counted as workdays. Enter times in 12-hour format, such as 08:00 AM or 01:00 PM. Time fields are disabled for Absent days. Leave is available only for dates covered by an approved leave request.</Notice>
                    <div className="max-h-[55vh] overflow-auto rounded border border-line">
                        <Table headers={['Date', 'Day', 'Status', 'AM In', 'AM Out', 'PM In', 'PM Out']}>
                            {calendar.map(day => {
                                const saved = savedDays.get(day.date);
                                const approvedLeave = db.leaves.some(leave => leave.empId === selectedEmployee?.id
                                    && leave.status === 'Approved' && leave.start <= day.date && leave.end >= day.date);
                                if (day.kind !== 'Workday') {
                                    return tableRow(<>
                                        {cell(fd(day.date), 'whitespace-nowrap')}
                                        {cell(day.weekday)}
                                        {cell(<span className="grid gap-1"><Badge>{day.kind}</Badge>{day.holidayName && <small className="text-muted">{day.holidayName}</small>}</span>)}
                                        {cell('—')}{cell('—')}{cell('—')}{cell('—')}
                                    </>, day.date);
                                }
                                const statusOptions = [['Unselected', 'Choose status'], ['Present', 'Present'], ['Absent', 'Absent']];
                                if (approvedLeave)
                                    statusOptions.push(['Leave', 'Approved leave']);
                                return tableRow(<>
                                    {cell(fd(day.date), 'whitespace-nowrap')}
                                    {cell(day.weekday)}
                                    {cell(<select name={`status_${day.date}`} defaultValue={saved?.status || (approvedLeave ? 'Leave' : 'Unselected')} aria-label={`${fd(day.date)} status`} className="h-11 min-w-[160px] rounded-md border border-input bg-card px-2 text-base text-ink focus:outline-none focus:ring-1 focus:ring-ring">
                                        {statusOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                                    </select>)}
                                    {cell(<Input name={`amIn_${day.date}`} type="text" placeholder="HH:MM" maxLength={8} pattern="(?:0[1-9]|1[0-2]):[0-5][0-9] [AP]M" defaultValue={dtrTimeTo12(saved?.amIn || '')} onChange={formatDtrTimeInput} disabled={saved?.status === 'Absent'} aria-label={`${fd(day.date)} AM In (12-hour format)`} className="h-11 min-w-[128px] text-base" />)}
                                    {cell(<Input name={`amOut_${day.date}`} type="text" placeholder="HH:MM" maxLength={8} pattern="(?:0[1-9]|1[0-2]):[0-5][0-9] [AP]M" defaultValue={dtrTimeTo12(saved?.amOut || '')} onChange={formatDtrTimeInput} disabled={saved?.status === 'Absent'} aria-label={`${fd(day.date)} AM Out (12-hour format)`} className="h-11 min-w-[128px] text-base" />)}
                                    {cell(<Input name={`pmIn_${day.date}`} type="text" placeholder="HH:MM" maxLength={8} pattern="(?:0[1-9]|1[0-2]):[0-5][0-9] [AP]M" defaultValue={dtrTimeTo12(saved?.pmIn || '')} onChange={formatDtrTimeInput} disabled={saved?.status === 'Absent'} aria-label={`${fd(day.date)} PM In (12-hour format)`} className="h-11 min-w-[128px] text-base" />)}
                                    {cell(<Input name={`pmOut_${day.date}`} type="text" placeholder="HH:MM" maxLength={8} pattern="(?:0[1-9]|1[0-2]):[0-5][0-9] [AP]M" defaultValue={dtrTimeTo12(saved?.pmOut || '')} onChange={formatDtrTimeInput} disabled={saved?.status === 'Absent'} aria-label={`${fd(day.date)} PM Out (12-hour format)`} className="h-11 min-w-[128px] text-base" />)}
                                </>, day.date);
                            })}
                        </Table>
                    </div>
                    {currentSummary && !currentSummary.error
                        ? <Notice><b>Present:</b> {currentSummary.present} · <b>Absent:</b> {currentSummary.absent} · <b>Late:</b> {Math.floor(currentSummary.lateMin / 60)} h {currentSummary.lateMin % 60} m · <b>CSC equivalent:</b> {summaryLateDays.toFixed(3)} day · <b>Estimated deduction:</b> {fm(summaryLateDed)}<div className="mt-1 text-xs">Formula: ({fm(monthly)} monthly basic salary ÷ 22 working days) × {summaryLateDays.toFixed(3)} day.</div></Notice>
                        : preview?.kind === 'dtr' && preview.error
                            ? <Notice kind="warning">{preview.error}</Notice>
                            : <Notice>Complete each workday’s status and time entries to see attendance totals and the estimated late deduction.</Notice>}
                    {period.end > todayISO() && <Notice kind="warning">Submit this DTR after {fd(period.end)}, when the full 15-day period has elapsed.</Notice>}
                    <Notice>Late minutes are calculated from AM In and PM In against the employee’s assigned schedule. Only lateness is deducted; undertime is not.</Notice>
                </>, record ? 'Save DTR' : 'Submit DTR');
                break;
            }
            case 'payroll':
                title = 'Add payroll record';
                subtitle = 'Amounts are computed from salary grade, allowances, DTR absences and deductions.';
                content = form('payroll', <><Field label="Employee" required><Select name="empId" options={employeeOptions(false)} value={3} required /></Field><Field label="Payroll period" required><Select name="periodId" value={payPeriod} options={periods().map(p => [p.id, p.label])} required /></Field><Notice>Record will be added as Processing. Review amounts before finalizing; adding a record does not release payment.</Notice></>, 'Add payroll record');
                break;
            case 'promotion':
                title = 'Record promotion';
                subtitle = <span className="inline-flex flex-wrap items-center gap-2"><EmployeeIdentity employee={e} /><span>· Currently {get('positions', e?.posId)?.title}, {sgName(db, e?.sgId)}</span></span>;
                content = form('promotion', <><Field label="New position" required><Select name="posId" value={e?.posId} options={db.positions.map(p => [p.id, p.title])} required /></Field><Field label="New salary grade" required><Select name="sgId" value={e?.sgId} options={db.salaryGrades.map(s => [s.id, `SG-${s.grade} · Step ${s.step} — ${fm(s.rate)}`])} required /></Field><Field label="Effective date" required><DateInput name="date" defaultValue={todayISO()} required /></Field><Notice>The employee’s position and salary grade are updated, and the change is added to promotion history. Future payroll uses the new rate.</Notice></>, 'Record promotion');
                break;
            case 'education':
                title = 'Add education';
                content = form('education', <><Field label="Level"><Select name="level" value="College" options={options(['Elementary', 'Secondary', 'Vocational', 'College', 'Graduate Studies'])} /></Field><Field label="School" required><Input name="school" required /></Field><Field label="Course / degree"><Input name="course" /></Field><Field label="Year graduated"><Input name="year" maxLength={4} /></Field></>, 'Add education');
                break;
            case 'eligibility':
                title = 'Civil Service Eligibility';
                subtitle = 'Record one eligibility at a time; upload its supporting certificate if available.';
                content = form('eligibility', <>
                    <Label className="flex items-center gap-2 text-sm font-medium">
                        <Checkbox checked={eligibilityNotApplicable} onCheckedChange={checked => setEligibilityNotApplicable(checked === true)} />
                        <span>Not Applicable / No Civil Service Eligibility</span>
                    </Label>
                    <input type="hidden" name="notApplicable" value={eligibilityNotApplicable ? 'Yes' : 'No'} />
                    {!eligibilityNotApplicable && <>
                        <Field label="Eligibility Title / Type" required>
                            <Input name="name" list="civil-service-eligibility-types" placeholder="Select or enter an eligibility" required />
                            <datalist id="civil-service-eligibility-types">
                                {['CES', 'CSEE', 'Career Service Professional', 'Career Service Subprofessional', 'RA 1080 - Board/Bar', 'PD 907 - Honor Graduate', 'Barangay Official', 'Under Special Laws', 'Category II Eligibility', 'Category IV Eligibility'].map(typeName => <option value={typeName} key={typeName} />)}
                            </datalist>
                        </Field>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Field label="Rating (enter N/A if non-exam)"><Input name="rating" placeholder="e.g., 82.40 or N/A" /></Field>
                            <Field label="Date of examination / conferment"><DateInput name="date" /></Field>
                        </div>
                        <Field label="Place of examination / conferment"><Input name="place" placeholder="City, municipality, or testing center" /></Field>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Field label="License number (if applicable)"><Input name="license" /></Field>
                            <Field label="License validity date (if applicable)"><DateInput name="licenseDate" /></Field>
                        </div>
                        <Field label="Supporting document (PDF, JPG, or PNG)">
                            <Input name="supportingDocument" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" />
                        </Field>
                        <Notice>Files must be 5 MB or smaller. Uploaded certificates are visible to signed-in HR users and Administrators.</Notice>
                    </>}
                </>, 'Save eligibility');
                break;
            case 'experience':
                title = 'Add work experience';
                content = form('experience', <><Field label="Agency or company" required><Input name="agency" required /></Field><Field label="Position" required><Input name="position" required /></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="From" required><DateInput name="from" required /></Field><Field label="To" required><DateInput name="to" required /></Field></div></>, 'Add experience');
                break;
            case 'department':
                title = 'Add department';
                content = form('department', <Field label="Department name" required><Input name="name" required /></Field>, 'Add department');
                break;
            case 'position':
                title = 'Add position';
                content = form('position', <><Field label="Position title" required><Input name="title" required /></Field><Field label="Plantilla item no." required><Input name="item" required /></Field></>, 'Add position');
                break;
            case 'addDoc':
                title = 'Add 201 file document';
                content = form('addDoc', <><Field label="Document name" required><Input name="name" maxLength={255} required /></Field><Field label="Date filed (leave blank if still missing)"><DateInput name="date" max={todayISO()} /></Field></>, 'Add document');
                break;
            case 'doc': {
                const doc = db.docs.find(d => d.empId === modal.id && d.type === modal.extra);
                title = doc?.date ? 'Mark document missing?' : 'Mark document filed?';
                content = <><p className="mb-5 text-sm">{modal.extra}</p><div className="flex justify-end gap-2"><Button onClick={() => setModal(null)}>Cancel</Button><Button tone="primary" onClick={() => doAction('doc', modal.id)}>Confirm</Button></div></>;
                break;
            }
            case 'removeRecord':
                title = 'Remove record?';
                content = <><p className="mb-5 text-sm">This permanently removes the selected record.</p><div className="flex justify-end gap-2"><Button onClick={() => setModal(null)}>Cancel</Button><Button tone="danger" onClick={() => doAction('removeRecord', modal.id)}>Remove</Button></div></>;
                break;
            case 'holiday':
                title = 'Add holiday';
                content = form('holiday', <><Field label="Date" required><DateInput name="date" required /></Field><Field label="Holiday name" required><Input name="name" required /></Field></>, 'Add holiday');
                break;
            case 'removeHoliday':
                title = 'Remove holiday?';
                content = <><p className="mb-5 text-sm">Working days are counted again for that date. This cannot be done for a finalized payroll period.</p><div className="flex justify-end gap-2"><Button onClick={() => setModal(null)}>Cancel</Button><Button tone="danger" onClick={() => {
                    if (!onlyAdmin('manage holidays'))
                        return;
                    const h = db.holidays.find(x => x.id === modal.id);
                    if (h && holidayLocked(db, h.date))
                        return notify('Period is finalized', 'A holiday cannot be removed from a finalized payroll period, because it would change its working days.', true);
                    update(copy => { copy.holidays = copy.holidays.filter(x => x.id !== modal.id); if (h) resyncDtrForDate(copy, h.date); log(copy, 'Removed holiday', 'Holiday', h ? `${h.name}, ${h.date}` : ''); });
                    setModal(null);
                    notify('Holiday removed');
                }}>Remove</Button></div></>;
                break;
            case 'removeRef':
                title = 'Remove reference data?';
                content = <><p className="mb-5 text-sm">This removes the selected value from reference data.</p><div className="flex justify-end gap-2"><Button onClick={() => setModal(null)}>Cancel</Button><Button tone="danger" onClick={() => {
                    if (!onlyAdmin('remove reference data'))
                        return;
                    const table = modal.extra, record = db[table].find((x) => x.id === modal.id);
                    const used = table === 'departments' ? db.employees.some(x => x.deptId === modal.id) : db.employees.some(x => x.posId === modal.id);
                    if (used)
                        return notify('Reference data in use', 'Update employee records before removing this value.', true);
                    update(copy => { copy[table] = copy[table].filter((x) => x.id !== modal.id); log(copy, 'Removed reference data', table, record?.name || record?.title); });
                    setModal(null);
                    notify('Reference data removed');
                }}>Remove</Button></div></>;
                break;
            default: return null;
        }
        return <Dialog title={title} subtitle={subtitle} onClose={() => setModal(null)} className={modal.type === 'dtr' ? 'max-w-6xl' : undefined}>{content}</Dialog>;
    };
    if (appLoading)
        return <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-muted" role="status">Connecting to PamHR…</div>;
    if (appError && !activeUser)
        return <div className="flex min-h-screen items-center justify-center bg-bg p-4"><Card className="max-w-lg p-6"><Notice kind="error">{appError}</Notice><Button className="mt-4" onClick={async () => { const { error } = await supabase.auth.signOut(); if (error) setAppError(error.message); }}>Sign out</Button></Card></div>;
    if (!activeUser)
        return <div className="login-screen-bg flex min-h-screen items-center justify-center p-4 sm:p-8">
            <div className="grid w-full max-w-5xl overflow-hidden rounded-md border border-line bg-card shadow-login md:grid-cols-2">
                <section className="login-brand-panel flex min-h-[250px] flex-col justify-center px-6 py-8 sm:px-10 md:min-h-[560px] md:px-12 lg:px-16">
                    <div className="mx-auto w-full max-w-lg">
                        <div className="flex items-center gap-4">
                            <img src={lguLogo} alt="LGU Pamplona seal" className="h-16 w-16 shrink-0 rounded-full bg-white object-contain p-1 sm:h-20 sm:w-20" />
                            <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">PamHR</h1><p className="text-sm text-side-muted">LGU Pamplona, Camarines Sur</p></div>
                        </div>
                        <div className="mt-8 sm:mt-12">
                            <h2 className="text-2xl font-bold leading-tight sm:text-3xl">Human Resource Information Management System</h2>
                            <p className="mt-4 max-w-lg text-side-muted">Employee records, 201 files, leave, daily time records and payroll in one application for the Municipal HR Office.</p>
                        </div>
                        <small className="mt-8 block text-side-muted">Municipal Human Resource Management Office</small>
                    </div>
                </section>
                <section className="flex items-center justify-center p-5 sm:p-8 md:p-10">
                    {recoverySession ? (
                    <form data-form="passwordRecovery" onSubmit={handleSubmit} className="grid w-full max-w-md gap-4">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold">Choose a new password</h2>
                            <p className="mt-1 text-sm text-muted">Set a new password for your PamHR account.</p>
                        </div>
                        <PasswordField label="New password (8+ characters)" name="next" autoComplete="new-password" minLength={8} visible={Boolean(passwordVisibility.recoveryNext)} onToggle={() => togglePasswordVisibility('recoveryNext')} />
                        <PasswordField label="Confirm new password" name="confirm" autoComplete="new-password" visible={Boolean(passwordVisibility.recoveryConfirm)} onToggle={() => togglePasswordVisibility('recoveryConfirm')} />
                        {loginError && <Notice kind="error">{loginError}</Notice>}
                        <Button type="submit" tone="primary" className="w-full">Update password</Button>
                    </form>
                ) : recovering ? (
                    <form data-form="recover" onSubmit={handleSubmit} className="grid w-full max-w-md gap-4">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold">Reset your password</h2>
                            <p className="mt-1 text-sm text-muted">We’ll email you a secure password reset link.</p>
                        </div>
                        {secret?.kind === 'reset-sent' && <Notice kind="info">If an account exists for <b>{secret.email}</b>, Supabase has sent a password reset email.</Notice>}
                        <Field label="Email address" required><Input name="email" type="email" autoComplete="email" autoFocus required className="w-full" /></Field>
                        {loginError && <Notice kind="error">{loginError}</Notice>}
                        <Button type="submit" tone="primary" className="w-full">Send reset link</Button>
                        <ShadButton type="button" variant="link" className="h-auto justify-self-center p-0 text-sm font-semibold text-brand" onClick={() => { setRecovering(false); setLoginError(''); setSecret(null); }}>Back to sign in</ShadButton>
                    </form>
                ) : (
                    <form data-form="login" onSubmit={handleSubmit} className="grid w-full max-w-md gap-4">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold">Sign in</h2>
                            <p className="mt-1 text-sm text-muted">Use your PamHR account to continue.</p>
                        </div>
                        <Field label="Email address" required><span className="login-input-wrap relative block"><UserRound className="login-input-icon pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" /><Input name="email" type="email" autoComplete="email" autoFocus placeholder=" " required className="w-full pl-9" /></span></Field>
                        <Field label="Password" required><span className="login-input-wrap relative block"><Lock className="login-input-icon pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" /><Input name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder=" " required className="w-full pl-9 pr-10" /><ShadButton variant="ghost" size="icon" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)} className="absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2 p-1.5 text-muted hover:text-ink">{showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</ShadButton></span></Field>
                        {loginError && <Notice kind="error">{loginError}</Notice>}
                        <ShadButton type="button" variant="link" className="h-auto justify-self-center p-0 text-sm font-semibold text-brand" onClick={() => { setRecovering(true); setLoginError(''); setSecret(null); }}>Forgot password?</ShadButton>
                        <Button type="submit" tone="primary" className="w-full"><LogIn className="h-4 w-4" aria-hidden="true" />Sign in</Button>
                    </form>
                )}
                </section>
            </div>
        </div>;
    const content = page === 'dashboard' ? dashboard() : page === 'employees' ? (employeeId ? profile() : employeeList()) : page === 'leave' ? leavePage() : page === 'dtr' ? dtrPage() : page === 'payroll' ? payrollPage() : page === 'reports' ? reportsPage() : page === 'account' ? accountPage() : settingsPage();
    return <>
        <div className={classes('min-h-screen md:grid md:grid-rows-[68px_minmax(0,1fr)]', collapsed ? 'md:grid-cols-[76px_minmax(0,1fr)]' : 'md:grid-cols-[250px_minmax(0,1fr)]')}>
            {mobileNav && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setMobileNav(false)} />}
            <header className="sticky top-0 z-30 flex min-w-0 items-center justify-between gap-2 border-b border-line bg-card px-3 shadow-sm sm:px-5 md:col-span-2 md:row-start-1 md:px-6">
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <ShadButton type="button" variant="outline" size="icon" onClick={() => setMobileNav(true)} aria-label="Open navigation" className="shrink-0 p-2 md:hidden"><span className="block h-0.5 w-5 bg-ink" /><span className="my-1 block h-0.5 w-5 bg-ink" /><span className="block h-0.5 w-5 bg-ink" /></ShadButton>
                    <img src={lguLogo} alt="LGU Pamplona seal" className="h-9 w-9 shrink-0 rounded-full bg-white object-contain p-0.5" />
                    <div className="min-w-0">
                        <b className="block truncate text-base leading-tight sm:text-lg">LGU-HRIS</b>
                        <small className="hidden text-xs text-muted sm:block">Human Resource Information System</small>
                    </div>
                    <ShadButton variant="ghost" size="icon" className="sidebar-toggle ml-1 hidden rounded border p-2 md:inline-flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}</ShadButton>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
                    <Button tone="primary" onClick={() => open('employee')} aria-label="Add Employee" className="px-2 sm:px-3"><Plus aria-hidden="true" className="h-4 w-4" /><span className="hidden sm:inline">Add Employee</span></Button>
                    <Button onClick={() => go('dtr')} aria-label="Upload DTR" className="hidden px-2 sm:inline-flex sm:px-3"><Upload aria-hidden="true" className="h-4 w-4" /><span className="hidden md:inline">Upload DTR</span></Button>
                    <span className="h-7 w-px bg-line" aria-hidden="true" />
                    <ShadButton type="button" variant="ghost" size="icon" aria-label={`Pending leave requests: ${db.leaves.filter(leave => leave.status === 'Pending').length}`} title="Pending leave requests" onClick={() => go('leave')} className="relative shrink-0">
                        <Bell aria-hidden="true" className="h-5 w-5" />
                        {db.leaves.filter(leave => leave.status === 'Pending').length > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">{db.leaves.filter(leave => leave.status === 'Pending').length}</span>}
                    </ShadButton>
                    <ShadButton type="button" variant="ghost" onClick={() => go('account')} aria-label={`Account: ${activeUser.name}`} className="flex h-auto shrink-0 items-center gap-2 px-1.5 py-1.5 sm:px-2">
                        <span className="avatar h-8 w-8">{activeUser.name.split(' ').map(word => word[0]).join('').slice(0, 2)}</span>
                        <span className="hidden min-w-0 text-left lg:block"><b className="block max-w-28 truncate text-xs leading-tight">{activeUser.name}</b><small className="text-muted">{activeUser.role === 'Administrator' ? 'HR Admin' : activeUser.role}</small></span>
                    </ShadButton>
                </div>
            </header>
            <aside className={classes('sidebar-ink fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-line bg-side px-3 py-5 transition-transform md:sticky md:top-[68px] md:row-start-2 md:h-[calc(100vh-68px)] md:w-auto md:translate-x-0', mobileNav ? 'translate-x-0' : '-translate-x-full', collapsed && 'md:px-2')}>
                <div className={classes('mb-6 flex items-center justify-end gap-2 px-2', collapsed && 'md:flex-col md:items-center md:gap-3 md:px-0')}><ShadButton variant="ghost" size="icon" className="sidebar-toggle rounded border p-2 md:hidden" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X className="h-5 w-5" /></ShadButton></div>
                <nav aria-label="Main" className="grid gap-1">{NAV.map(([key, label]) => {
                    const Icon = icons[key];
                    return <ShadButton key={key} type="button" variant="ghost" title={collapsed ? label : undefined} aria-label={label} aria-current={page === key ? 'page' : undefined} onClick={() => go(key)} className={classes('sidebar-nav-link w-full justify-start gap-3 rounded px-3 py-3 text-left text-sm font-medium', page === key && 'sidebar-nav-link-active', collapsed && 'md:justify-center md:px-2')}><Icon className="h-5 w-5 shrink-0" /><span className={collapsed ? 'md:hidden' : ''}>{label}</span></ShadButton>;
                })}</nav>
                <div className={classes('sidebar-footer mt-auto flex items-center gap-3 border-t px-2 pt-4', collapsed && 'md:flex-col md:gap-2 md:px-0')}><span className="avatar">{activeUser.name.split(' ').map((w) => w[0]).join('')}</span><div className={classes('min-w-0 flex-1', collapsed && 'md:hidden')}><b className="block truncate text-sm">{activeUser.name}</b><small className="sidebar-muted text-xs">{activeUser.role}</small></div><ShadButton type="button" variant="ghost" onClick={() => confirm('logout')} aria-label="Sign out" title={collapsed ? 'Sign out' : undefined} className={classes('sidebar-signout h-auto min-w-0 gap-1.5 px-0 py-0 text-xs font-semibold hover:bg-transparent', collapsed && 'md:rounded md:p-2')}><LogOut className={collapsed ? 'h-3.5 w-3.5 md:h-5 md:w-5' : 'h-3.5 w-3.5'} aria-hidden="true" /><span className={collapsed ? 'md:hidden' : ''}>Sign out</span></ShadButton></div>
            </aside>
            <main className="min-w-0 px-4 pb-10 pt-6 sm:px-6 md:col-start-2 md:row-start-2 md:px-8 md:pt-7">{content}</main>
        </div>
        <NotificationContainer notifications={toasts} />
        {renderModal()}
    </>;
}
function D(value) { return new Date(value + 'T00:00:00'); }