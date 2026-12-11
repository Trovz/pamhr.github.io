import { describe, expect, it } from 'vitest';
import { reportHeadcount, reportAttendance, reportPayroll, holidayLocked, resyncDtrForDate, cleanCode, newRecoveryCode, newTempPassword, calcLeaveAccrual, calcLateDeduction, calcPay, cscLateDays, compareEmployeesByLastName, currentPeriodId, dtrCalendar, dtrRecordComplete, dtrStatus, dtrTimeTo24, employeeMayUseLeaveType, ename, isDB, isPermanentEmployee, migrateDtr, mins, periodById, periodForDate, periods, r2, resetIneligibleAnnualLeaveCredits, seed, sortEmployeesByLastName, summarizeDtrDays, workdays, autoCreatePayrollDrafts, syncPayrollForDtr, payrollSyncPlan, missingDtrEmployees } from './domain';

const emp = (db, id) => db.employees.find((e) => e.id === id);
const completeDtrRecord = (db, employee, periodId, id = 1, { absent = 0, lateMin = 0 } = {}) => {
    const period = periodById(periodId), workDates = dtrCalendar(db, period).filter(day => day.kind === 'Workday');
    const lateTime = 480 + lateMin;
    const lateIn = `${String(Math.floor(lateTime / 60)).padStart(2, '0')}:${String(lateTime % 60).padStart(2, '0')}`;
    const days = workDates.map((day, index) => index < absent
        ? { date: day.date, status: 'Absent' }
        : { date: day.date, status: 'Present', amIn: index === absent ? lateIn : '08:00', amOut: '12:00', pmIn: '13:00', pmOut: '17:00' });
    return { id, empId: employee.id, periodId, ...summarizeDtrDays(db, employee, period, days) };
};

describe('employee display names', () => {
  it('displays last name, first name, and a single middle-initial period', () => {
    expect(ename({ first: 'Juan', mi: 'A.', last: 'Dela Cruz' })).toBe('Dela Cruz, Juan A.');
    expect(ename({ first: 'Juan', mi: 'A', last: 'Dela Cruz' })).toBe('Dela Cruz, Juan A.');
    expect(ename({ first: 'Juan', mi: '', last: 'Dela Cruz' })).toBe('Dela Cruz, Juan');
    expect(ename(null)).toBe('(removed)');
  });
});

describe('periods', () => {
  it('starts October 2026 and runs three months past today', () => {
    const list = periods('2026-12-05');
    expect(list[0].id).toBe('2026-10-a');
    expect(list.at(-1).id).toBe('2027-03-b');
    expect(list).toHaveLength(12);
  });

  it('keeps growing after September 2027', () => {
    const list = periods('2028-06-20');
    expect(list[0].id).toBe('2026-10-a');
    expect(list.at(-1).id).toBe('2028-09-b');
    expect(list.some((p) => p.id === '2027-10-a')).toBe(true);
  });

  it('finds any valid period by id and by date', () => {
    expect(periodById('2030-02-b')).toMatchObject({ start: '2030-02-16', end: '2030-02-28' });
    expect(periodById('2028-02-b').end).toBe('2028-02-29');
    expect(periodById('2026-13-a')).toBeUndefined();
    expect(periodById('nope')).toBeUndefined();
    expect(periodForDate('2027-11-15').id).toBe('2027-11-a');
    expect(periodForDate('2027-11-16').id).toBe('2027-11-b');
    expect(currentPeriodId('2027-01-31')).toBe('2027-01-b');
  });

  it('has unique ids and correct month ends', () => {
    const list = periods('2027-06-01');
    expect(new Set(list.map((p) => p.id)).size).toBe(list.length);
    expect(list.find((p) => p.id === '2027-02-b').end).toBe('2027-02-28');
    expect(list.find((p) => p.id === '2026-12-b').end).toBe('2026-12-31');
  });
});

describe('annual leave eligibility', () => {
  it('uses the employment type name to identify Permanent employees', () => {
    const db = seed();
    expect(isPermanentEmployee(db, 1)).toBe(true);
    expect(isPermanentEmployee(db, 4)).toBe(false);
    expect(isPermanentEmployee(db, 5)).toBe(false);
    expect(employeeMayUseLeaveType(db, 1, 1)).toBe(true);
    expect(employeeMayUseLeaveType(db, 4, 1)).toBe(false);
    expect(employeeMayUseLeaveType(db, 5, 2)).toBe(false);
    expect(employeeMayUseLeaveType(db, 5, 3)).toBe(true);

    db.types = db.types.map(type => type.name === 'Permanent' ? { ...type, id: 22 } : type);
    db.employees[0].typeId = 22;
    expect(isPermanentEmployee(db, 1)).toBe(true);
  });

  it('starts non-Permanent employees with no VL/SL balance and resets existing balances', () => {
    const db = seed();
    const annualLeaveIds = new Set(db.leaveTypes.filter(type => ['Vacation Leave', 'Sick Leave'].includes(type.name)).map(type => type.id));
    const jobOrderCredits = db.credits.filter(credit => credit.empId === 5 && annualLeaveIds.has(credit.typeId));
    const requestHistory = db.leaves.filter(leave => leave.empId === 5);
    expect(jobOrderCredits.every(credit => credit.total === 0 && credit.used === 0)).toBe(true);

    jobOrderCredits.forEach(credit => Object.assign(credit, { total: 15, used: 4, openingBalance: 10, balanceAsOf: '2026-01-01' }));
    resetIneligibleAnnualLeaveCredits(db, 5);
    expect(jobOrderCredits.every(credit => credit.total === 0 && credit.used === 0 && credit.openingBalance === null && credit.balanceAsOf === null)).toBe(true);
    expect(db.leaves.filter(leave => leave.empId === 5)).toEqual(requestHistory);
  });
});

describe('employee name sorting', () => {
  it('sorts by last name, then first name, without mutating the source array', () => {
    const employees = [
      { id: 1, first: 'Rita', last: 'Santos' },
      { id: 2, first: 'Ana', last: 'dela Cruz' },
      { id: 3, first: 'Juan', last: 'Santos' },
    ];

    expect(sortEmployeesByLastName(employees).map(employee => employee.id)).toEqual([2, 3, 1]);
    expect(employees.map(employee => employee.id)).toEqual([1, 2, 3]);
    expect(compareEmployeesByLastName(employees[1], employees[0])).toBeLessThan(0);
  });
});

describe('automatic payroll drafts', () => {
  it('does not create drafts while active employees are missing DTR', () => {
    const db = seed();
    db.dtr = [];
    expect(autoCreatePayrollDrafts(db, '2026-11-16')).toBe(0);
  });

  it('creates drafts for completed periods only when DTR is complete', () => {
    const db = seed();
    db.dtr = [];
    const period = periodById('2026-10-b');
    const active = db.employees.filter((employee) => employee.status === 'Active');
    active.forEach((employee, index) => {
      db.dtr.push(completeDtrRecord(db, employee, period.id, index + 1));
    });

    const created = autoCreatePayrollDrafts(db, '2026-11-16');
    expect(created).toBe(active.length);
    expect(autoCreatePayrollDrafts(db, '2026-11-16')).toBe(0);
  });

  it('does not create drafts for finalized periods', () => {
    const db = seed();
    db.periodStatus['2026-10-b'] = 'Finalized';
    db.dtr = [];
    const period = periodById('2026-10-b');
    db.employees.filter((employee) => employee.status === 'Active').forEach((employee, index) => {
      db.dtr.push({ id: index + 1, empId: employee.id, periodId: period.id, present: workdays(db, period.start, period.end), absent: 0, lateMin: 0 });
    });
    expect(autoCreatePayrollDrafts(db, '2026-11-16')).toBe(0);
  });
});

describe('calcPay', () => {
  const db = seed();
  const period = periods()[0];

  it('computes semi-monthly basic pay and PERA', () => {
    const pay = calcPay(db, emp(db, 4), period);
    expect(pay.monthly).toBe(db.salaryGrades.find((s) => s.id === emp(db, 4).sgId).rate);
    expect(pay.basic).toBe(r2(pay.monthly / 2));
    expect(pay.other).toBe(1000);
  });

  it('halves percentage and flat deductions per period', () => {
    const pay = calcPay(db, emp(db, 4), period);
    const by = Object.fromEntries(pay.items.map((i) => [i.name, i.amount]));
    expect(by.GSIS).toBe(r2(pay.monthly * 0.09 / 2));
    expect(by.PhilHealth).toBe(r2(pay.monthly * 0.025 / 2));
    expect(by['Pag-IBIG']).toBe(100);
  });

  it('adds RHU hazard pay of 10% of basic', () => {
    const rhu = emp(db, 3);
    const pay = calcPay(db, rhu, period);
    expect(pay.hazard).toBe(r2(pay.basic * 0.1));
  });

  it('includes loan deductions for the borrower', () => {
    const pay = calcPay(db, emp(db, 3), period);
    expect(pay.items.some((i) => i.name === 'GSIS Salary Loan' && i.amount === 812)).toBe(true);
  });

  it('deducts absences at monthly rate over 22 days', () => {
    const pay = calcPay(db, emp(db, 3), periods().find((p) => p.id === '2026-10-a'));
    expect(pay.daysAbsent).toBe(1);
    expect(pay.absentDed).toBe(r2(pay.monthly / 22));
  });

  it('charges no deductions to Job Order staff', () => {
    const jo = emp(db, 5);
    const pay = calcPay(db, jo, period);
    expect(pay.items).toEqual([]);
    expect(pay.net).toBe(r2(pay.gross - pay.absentDed - pay.lateDed));
  });

  it('does not crash when an assigned allowance was deleted', () => {
    const broken = seed();
    broken.allowances = [];
    expect(() => calcPay(broken, emp(broken, 1), period)).not.toThrow();
    expect(calcPay(broken, emp(broken, 1), period).other).toBe(0);
  });

  it('net equals gross minus absences and deductions', () => {
    const pay = calcPay(db, emp(db, 1), period);
    expect(pay.net).toBe(r2(pay.gross - pay.absentDed - pay.otherDed));
  });
});

describe('cscLateDays', () => {
    it('converts whole hours at 0.125 day each', () => {
        expect(cscLateDays(60)).toBe(0.125);
        expect(cscLateDays(240)).toBe(0.5);
        expect(cscLateDays(480)).toBe(1);
    });

    it('matches every value of the CSC table for 1 to 60 minutes', () => {
        const table = '.002 .004 .006 .008 .010 .012 .015 .017 .019 .021 .023 .025 .027 .029 .031 .033 .035 .037 .040 .042 .044 .046 .048 .050 .052 .054 .056 .058 .060 .062 .065 .067 .069 .071 .073 .075 .077 .079 .081 .083 .085 .087 .090 .092 .094 .096 .098 .100 .102 .104 .106 .108 .110 .112 .115 .117 .119 .121 .123 .125'.split(' ').map(Number);
        table.forEach((value, i) => expect(cscLateDays(i + 1)).toBe(value));
    });

    it('converts minutes using the CSC table values', () => {
        expect(cscLateDays(1)).toBe(0.002);
        expect(cscLateDays(15)).toBe(0.031);
        expect(cscLateDays(30)).toBe(0.062);
        expect(cscLateDays(45)).toBe(0.094);
        expect(cscLateDays(59)).toBe(0.123);
    });

    it('adds hours and leftover minutes separately', () => {
        expect(cscLateDays(90)).toBe(0.187);
        expect(cscLateDays(155)).toBe(0.125 * 2 + 0.073);
    });

    it('returns zero for no or invalid late time', () => {
        expect(cscLateDays(0)).toBe(0);
        expect(cscLateDays(-5)).toBe(0);
        expect(cscLateDays(undefined)).toBe(0);
    });
});

describe('dtrStatus', () => {
    it('reports Not recorded without a record', () => {
        expect(dtrStatus(undefined)).toBe('Not recorded');
    });

    it('prioritises absences, then late, then present', () => {
        expect(dtrStatus({ absent: 1, lateMin: 10 })).toBe('Absent');
        expect(dtrStatus({ absent: 0, lateMin: 10 })).toBe('Late');
        expect(dtrStatus({ absent: 0, lateMin: 0 })).toBe('Present');
        expect(dtrStatus({ present: 0, absent: 0, lateMin: 0, days: [{ status: 'Leave' }] })).toBe('On Leave');
    });
});

describe('late deduction in payroll', () => {
    it('calculates the peso equivalent from the CSC day fraction and daily basic rate', () => {
        expect(calcLateDeduction(22000, 0.125)).toBe(125);
        expect(calcLateDeduction(22000, 0)).toBe(0);
    });

    it('deducts late using the CSC fraction of the daily rate', () => {
        const db = seed();
        const period = periodById('2026-10-a');
        const e = emp(db, 2);
        const pay = calcPay(db, e, period);
        expect(pay.lateMin).toBe(9);
        expect(pay.lateDays).toBe(0.019);
        expect(pay.lateDed).toBe(r2(0.019 * pay.monthly / 22));
        expect(pay.net).toBe(r2(pay.gross - pay.absentDed - pay.lateDed - pay.otherDed));
    });

    it('has no late or absence deduction when no DTR is recorded', () => {
        const db = seed();
        db.dtr = [];
        const pay = calcPay(db, emp(db, 2), periodById('2026-10-a'));
        expect(pay.lateDed).toBe(0);
        expect(pay.absentDed).toBe(0);
    });

    it('never deducts undertime', () => {
        const db = seed();
        expect(Object.keys(db.dtr[0]).sort()).toEqual(['absent', 'days', 'empId', 'id', 'lateMin', 'periodId', 'present']);
    });
});

describe('daily DTR summaries', () => {
    it('includes weekends in the calendar but summarizes only scheduled workdays', () => {
        const db = seed();
        const period = periodById('2026-11-a');
        const calendar = dtrCalendar(db, period);
        const workdaysInPeriod = calendar.filter(day => day.kind === 'Workday');
        expect(calendar.some(day => day.kind === 'Rest day')).toBe(true);

        const days = workdaysInPeriod.map((day, index) => index === 0
            ? { date: day.date, status: 'Present', amIn: '08:05', amOut: '12:00', pmIn: '13:10', pmOut: '17:00' }
            : { date: day.date, status: 'Absent' });
        const summary = summarizeDtrDays(db, emp(db, 1), period, days);

        expect(summary).toMatchObject({ present: 1, absent: workdaysInPeriod.length - 1, lateMin: 15 });
        expect(summary.days).toHaveLength(workdaysInPeriod.length);
    });

    it('requires an approved leave request before a workday can be marked Leave', () => {
        const db = seed();
        const period = periodById('2026-11-a');
        const workdaysInPeriod = dtrCalendar(db, period).filter(day => day.kind === 'Workday');
        const days = workdaysInPeriod.map((day, index) => ({
            date: day.date,
            status: index === 0 ? 'Leave' : 'Absent',
        }));

        expect(summarizeDtrDays(db, emp(db, 1), period, days).error).toMatch(/approved leave/i);
        db.leaves.push({ id: 99, empId: 1, status: 'Approved', start: workdaysInPeriod[0].date, end: workdaysInPeriod[0].date });
        expect(summarizeDtrDays(db, emp(db, 1), period, days)).toMatchObject({ present: 0, absent: workdaysInPeriod.length - 1 });
    });

    it('rejects invalid time order and missing workday statuses', () => {
        const db = seed();
        const period = periodById('2026-11-a');
        const workdaysInPeriod = dtrCalendar(db, period).filter(day => day.kind === 'Workday');
        const days = workdaysInPeriod.map(day => ({ date: day.date, status: 'Absent' }));
        days[0] = { date: days[0].date, status: 'Present', amIn: '08:00', amOut: '07:59', pmIn: '13:00', pmOut: '17:00' };
        expect(summarizeDtrDays(db, emp(db, 1), period, days).error).toMatch(/time order/i);
        days[0] = { date: days[0].date, status: 'Unselected' };
        expect(summarizeDtrDays(db, emp(db, 1), period, days).error).toMatch(/choose present/i);
    });
});

describe('seeded DTR', () => {
    it('has a record for every active employee in October 1-15 that matches its working days', () => {
        const db = seed();
        const period = periodById('2026-10-a');
        const records = db.dtr.filter((d) => d.periodId === period.id);
        expect(records).toHaveLength(db.employees.filter((e) => e.status === 'Active').length);
        records.forEach((d) => expect(d.present + d.absent).toBe(workdays(db, period.start, period.end)));
    });
});

describe('migrateDtr', () => {
    const old = (db) => {
        db.dtr = [
            { id: 1, empId: 3, date: '2026-10-09', amIn: '', amOut: '', pmIn: '', pmOut: '', absent: true },
            { id: 2, empId: 3, date: '2026-10-12', amIn: '08:14', amOut: '12:00', pmIn: '13:00', pmOut: '17:00', absent: false },
            { id: 3, empId: 3, date: '2026-10-13', amIn: '08:00', amOut: '12:00', pmIn: '13:05', pmOut: '17:00', absent: false },
            { id: 4, empId: 3, date: '2026-10-27', amIn: '08:00', amOut: '12:00', pmIn: '13:00', pmOut: '17:00', absent: false },
        ];
        return db;
    };

    it('turns daily entries into per-period totals', () => {
        const db = migrateDtr(old(seed()));
        const a = db.dtr.find((d) => d.periodId === '2026-10-a');
        expect(a).toMatchObject({ empId: 3, present: 2, absent: 1, lateMin: 19 });
        expect(db.dtr.find((d) => d.periodId === '2026-10-b')).toMatchObject({ present: 1, absent: 0, lateMin: 0 });
    });

    it('leaves data already in the new format unchanged', () => {
        const db = seed();
        const before = JSON.stringify(db.dtr);
        expect(JSON.stringify(migrateDtr(db).dtr)).toBe(before);
    });
});

describe('calcLeaveAccrual', () => {
  it('adds 1.25 days per full month', () => {
    expect(calcLeaveAccrual(10, '2026-01-15', '2026-04-15')).toBe(13.75);
  });

  it('does not accrue before the month anniversary', () => {
    expect(calcLeaveAccrual(10, '2026-01-15', '2026-02-14')).toBe(10);
  });

  it('returns the opening balance when the date is in the past or invalid', () => {
    expect(calcLeaveAccrual(10, '2026-05-01', '2026-01-01')).toBe(10);
    expect(calcLeaveAccrual(10, 'nope', '2026-01-01')).toBe(10);
  });

  it('handles month ends such as the 31st', () => {
    expect(calcLeaveAccrual(0, '2026-01-31', '2026-02-28')).toBe(1.25);
  });
});

describe('helpers', () => {
  it('mins converts HH:MM to minutes', () => {
    expect(mins('08:30')).toBe(510);
  });

  it('converts 12-hour DTR time input to 24-hour time', () => {
    expect(dtrTimeTo24('08:30 AM')).toBe('08:30');
    expect(dtrTimeTo24('12:00 AM')).toBe('00:00');
    expect(dtrTimeTo24('12:00 PM')).toBe('12:00');
    expect(dtrTimeTo24('01:15 PM')).toBe('13:15');
    expect(dtrTimeTo24('13:15 PM')).toBe('');
  });

  it('workdays skips weekends and holidays', () => {
    const db = seed();
    expect(workdays(db, '2026-11-02', '2026-11-06')).toBe(4);
    expect(workdays(db, '2026-11-07', '2026-11-08')).toBe(0);
  });

  it('seed data passes the storage validator', () => {
    expect(isDB(seed())).toBe(true);
    expect(isDB({})).toBe(false);
  });
});

describe('migrateDtr for saved payroll records', () => {
    it('gives records saved before the late deduction a zero late amount', () => {
        const db = seed();
        db.payroll = db.payroll.map(({ lateMin, lateDays, lateDed, ...rest }) => rest);
        migrateDtr(db);
        db.payroll.forEach((r) => {
            expect(r.lateDed).toBe(0);
            expect(r.lateDays).toBe(0);
        });
    });

    it('keeps late amounts that records already have', () => {
        const db = seed();
        const before = db.payroll.map((r) => r.lateDed);
        migrateDtr(db);
        expect(db.payroll.map((r) => r.lateDed)).toEqual(before);
    });
});

describe('account recovery codes', () => {
  it('makes codes in the XXXX-XXXX-XXXX format without look-alike characters', () => {
    for (let i = 0; i < 50; i++) expect(newRecoveryCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
  it('makes different codes each time', () => {
    expect(new Set(Array.from({ length: 100 }, newRecoveryCode)).size).toBe(100);
  });
  it('makes temporary passwords of at least 8 characters', () => {
    expect(newTempPassword().length).toBeGreaterThanOrEqual(8);
  });
  it('ignores case, spaces and dashes when comparing a typed code', () => {
    expect(cleanCode(' ab2c-d3ef-gh4j ')).toBe('AB2CD3EFGH4J');
  });
});

describe('holidays', () => {
  const base = () => { const db = seed(); db.holidays = []; db.periodStatus = {}; db.dtr = [{ id: 1, empId: 1, periodId: '2026-10-a', present: workdays(db, '2026-10-01', '2026-10-15'), absent: 0, lateMin: 0 }]; return db; };
  it('reduces recorded present days when a weekday holiday is added to an open period', () => {
    const db = base();
    const before = db.dtr[0].present;
    db.holidays.push({ id: 1, date: '2026-10-08', name: 'Test holiday' });
    expect(resyncDtrForDate(db, '2026-10-08')).toBe(1);
    expect(db.dtr[0].present).toBe(before - 1);
  });
  it('removes a newly declared holiday from saved daily details and recomputes totals', () => {
    const db = seed();
    db.holidays = [];
    db.periodStatus = {};
    const period = periodById('2026-11-a');
    const employee = emp(db, 1);
    const days = dtrCalendar(db, period).filter(day => day.kind === 'Workday').map(day => ({
      date: day.date, status: 'Present', amIn: '08:00', amOut: '12:00', pmIn: '13:00', pmOut: '17:00',
    }));
    const original = summarizeDtrDays(db, employee, period, days);
    db.dtr = [{ id: 1, empId: employee.id, periodId: period.id, ...original }];
    const holidayDate = days[0].date;
    db.holidays.push({ id: 1, date: holidayDate, name: 'Test holiday' });

    expect(resyncDtrForDate(db, holidayDate)).toBe(1);
    expect(db.dtr[0].days).toHaveLength(days.length - 1);
    expect(db.dtr[0]).toMatchObject({ present: days.length - 1, absent: 0, lateMin: 0 });
  });
  it('does not change a weekend date, and never goes below zero', () => {
    const db = base();
    db.holidays.push({ id: 1, date: '2026-10-10', name: 'Saturday' });
    expect(resyncDtrForDate(db, '2026-10-10')).toBe(0);
  });
  it('leaves a finalized period alone and reports it as locked', () => {
    const db = base();
    db.periodStatus['2026-10-a'] = 'Finalized';
    db.holidays.push({ id: 1, date: '2026-10-08', name: 'Test holiday' });
    expect(holidayLocked(db, '2026-10-08')).toBe(true);
    expect(resyncDtrForDate(db, '2026-10-08')).toBe(0);
    expect(holidayLocked(db, '2026-10-20')).toBe(false);
  });
});

describe('reports', () => {
  const db = seed();
  it('headcount counts every employee exactly once', () => {
    const { rows, totals } = reportHeadcount(db);
    expect(totals.total).toBe(db.employees.length);
    expect(rows.reduce((n, r) => n + r.total, 0)).toBe(db.employees.length);
    expect(totals.active + totals.inactive).toBe(totals.total);
  });
  it('payroll by department adds up to the payroll records of the period', () => {
    const recs = db.payroll.filter(r => r.periodId === '2026-10-a');
    const { rows, totals } = reportPayroll(db, '2026-10-a');
    expect(totals.employees).toBe(recs.length);
    expect(totals.net).toBeCloseTo(recs.reduce((n, r) => n + r.net, 0), 2);
    expect(totals.gross - totals.deductions).toBeCloseTo(totals.net, 2);
    expect(rows.reduce((n, r) => n + r.net, 0)).toBeCloseTo(totals.net, 2);
  });
  it('attendance totals match the DTR records of the period', () => {
    const recs = db.dtr.filter(d => d.periodId === '2026-10-a');
    const { totals } = reportAttendance(db, '2026-10-a');
    expect(totals.present).toBe(recs.reduce((n, d) => n + d.present, 0));
    expect(totals.absent).toBe(recs.reduce((n, d) => n + d.absent, 0));
    expect(totals.lateMin).toBe(recs.reduce((n, d) => n + d.lateMin, 0));
  });
  it('returns empty reports for a period with no records', () => {
    expect(reportPayroll(db, '2027-09-b').rows).toEqual([]);
    expect(reportAttendance(db, '2027-09-b').totals.recorded).toBe(0);
  });
});

describe('DTR changes reflect in payroll', () => {
  const setup = () => { const db = seed(); db.payroll = []; db.dtr = []; db.periodStatus = {}; return db; };
  const active = (db) => db.employees.find((e) => e.status === 'Active');

  it('creates a Processing payroll record when a DTR is added', () => {
    const db = setup(), e = active(db);
    db.dtr.push(completeDtrRecord(db, e, '2026-11-a', 1, { absent: 1, lateMin: 30 }));
    expect(syncPayrollForDtr(db, e.id, '2026-11-a', 'hr.staff', '2026-11-16')).toBe('create');
    const r = db.payroll.find((x) => x.empId === e.id && x.periodId === '2026-11-a');
    expect(r).toMatchObject({ status: 'Processing', daysAbsent: 1, lateMin: 30, processedBy: 'hr.staff', processedOn: '2026-11-16' });
    expect(r.net).toBe(calcPay(db, e, periodById('2026-11-a')).net);
  });

  describe('payroll DTR completeness', () => {
    it('lists active employees missing a DTR for a period', () => {
      const db = seed();
      db.dtr = [completeDtrRecord(db, emp(db, 1), '2026-11-a')];
      db.employees.find(employee => employee.id === 8).status = 'Active';

      expect(missingDtrEmployees(db, '2026-11-a').map(employee => employee.id))
        .toEqual(db.employees.filter(employee => employee.status === 'Active' && employee.id !== 1).map(employee => employee.id));
    });
    it('treats a legacy period summary as incomplete until daily details are entered', () => {
      const db = seed();
      db.dtr = [{ id: 1, empId: 1, periodId: '2026-11-a', present: 9, absent: 0, lateMin: 0, days: [] }];
      expect(dtrRecordComplete(db, 1, '2026-11-a')).toBe(false);
      expect(missingDtrEmployees(db, '2026-11-a').map(employee => employee.id)).toContain(1);
    });
  });

  it('recalculates the payroll record when the DTR is edited', () => {
    const db = setup(), e = active(db);
    db.dtr.push(completeDtrRecord(db, e, '2026-11-a'));
    syncPayrollForDtr(db, e.id, '2026-11-a', 'hr.staff');
    const before = db.payroll[0].net, id = db.payroll[0].id;
    Object.assign(db.dtr[0], completeDtrRecord(db, e, '2026-11-a', 1, { absent: 2, lateMin: 45 }));
    expect(syncPayrollForDtr(db, e.id, '2026-11-a', 'hr.admin')).toBe('update');
    expect(db.payroll).toHaveLength(1);
    expect(db.payroll[0]).toMatchObject({ id, daysAbsent: 2, lateMin: 45, processedBy: 'hr.admin' });
    expect(db.payroll[0].net).toBeLessThan(before);
  });

  it('removes the Processing record when the DTR is removed', () => {
    const db = setup(), e = active(db);
    db.dtr.push(completeDtrRecord(db, e, '2026-11-a'));
    syncPayrollForDtr(db, e.id, '2026-11-a', 'hr.staff');
    db.dtr = [];
    expect(syncPayrollForDtr(db, e.id, '2026-11-a', 'hr.staff')).toBe('remove');
    expect(db.payroll).toHaveLength(0);
  });

  it('never touches a finalized period', () => {
    const db = setup(), e = active(db);
    db.dtr.push(completeDtrRecord(db, e, '2026-11-a'));
    db.periodStatus['2026-11-a'] = 'Finalized';
    expect(payrollSyncPlan(db, e.id, '2026-11-a').action).toBeNull();
    expect(syncPayrollForDtr(db, e.id, '2026-11-a', 'hr.staff')).toBeNull();
    expect(db.payroll).toHaveLength(0);
  });

  it('does not create payroll for an inactive employee', () => {
    const db = setup(), e = active(db);
    e.status = 'Inactive';
    db.dtr.push(completeDtrRecord(db, e, '2026-11-a'));
    expect(syncPayrollForDtr(db, e.id, '2026-11-a', 'hr.staff')).toBeNull();
  });
});
