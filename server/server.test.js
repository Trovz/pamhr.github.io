import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { calcPay, isDB, missingDtrEmployees, periodById, seed, workdays } from '../src/domain.js';
import { createApp, loadConfig } from './app.js';
import { closeDb, first, loadState, openDb, rows, run } from './db.js';
import { clearData, seedDatabase } from './setup.js';

process.env.BCRYPT_COST = '4';

const testEnv = process.env.TEST_DATABASE_URL
    ? { DATABASE_URL: process.env.TEST_DATABASE_URL, DB_SSL: process.env.TEST_DB_SSL }
    : {
    DB_HOST: process.env.TEST_DB_HOST || '127.0.0.1',
    DB_PORT: process.env.TEST_DB_PORT || '3306',
    DB_USER: process.env.TEST_DB_USER || 'pamhr',
    DB_PASSWORD: process.env.TEST_DB_PASSWORD ?? 'pamhr-local',
    DB_NAME: process.env.TEST_DB_NAME || 'pamhr_test',
};
const testDbName = testEnv.DATABASE_URL ? decodeURIComponent(new URL(testEnv.DATABASE_URL).pathname.slice(1)) : testEnv.DB_NAME;

let db, app, skipReason = '';
if (!testDbName.endsWith('_test')) {
    skipReason = 'The test database name must end with _test so the tests never touch real data';
}
else {
    try {
        db = await openDb(testEnv);
    }
    catch (e) {
        skipReason = `no test database reachable (${e.code || e.message})`;
    }
}
if (skipReason)
    console.warn(`Server tests skipped: ${skipReason}. See docs/BACKEND.md, "Running the tests".`);

const suite = describe.skipIf(Boolean(skipReason));
const config = { ...loadConfig({}), origins: ['http://localhost:5173'] };

beforeEach(async () => {
    if (skipReason)
        return;
    await clearData(db);
    await seedDatabase(db);
    app = createApp(db, config);
});

afterAll(async () => {
    if (db)
        await closeDb(db);
});

const signIn = async (username = 'hr.admin', password = 'admin123') => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ username, password });
    return { agent, res };
};

suite('authentication', () => {
    it('blocks every data route until you sign in', async () => {
        for (const path of ['/api/state', '/api/employees', '/api/payroll', '/api/audit'])
            expect((await request(app).get(path)).status).toBe(401);
    });

    it('signs in with the sample accounts and sets a protected cookie', async () => {
        const { res } = await signIn();
        expect(res.status).toBe(200);
        expect(res.body.user).toMatchObject({ username: 'hr.admin', role: 'Administrator' });
        const cookie = res.headers['set-cookie'][0];
        expect(cookie).toMatch(/HttpOnly/i);
        expect(cookie).toMatch(/SameSite=Lax/i);
    });

    it('gives the same error for a wrong password and an unknown user', async () => {
        const wrong = await request(app).post('/api/auth/login').send({ username: 'hr.admin', password: 'nope' });
        const unknown = await request(app).post('/api/auth/login').send({ username: 'nobody', password: 'nope' });
        expect(wrong.status).toBe(401);
        expect(unknown.status).toBe(401);
        expect(wrong.body.error).toBe(unknown.body.error);
    });

    it('locks the account after 5 wrong passwords, even for the right password', async () => {
        for (let i = 0; i < 5; i++)
            await request(app).post('/api/auth/login').send({ username: 'hr.staff', password: 'wrong' });
        const res = await request(app).post('/api/auth/login').send({ username: 'hr.staff', password: 'staff123' });
        expect(res.status).toBe(429);
    });

    it('stores only hashed passwords and never returns them', async () => {
        const { passwordHash: hash } = await first(db, 'SELECT passwordHash FROM users WHERE username = ?', ['hr.admin']);
        expect(hash).toMatch(/^\$2[aby]\$/);
        expect(hash).not.toContain('admin123');
        const { agent } = await signIn();
        for (const path of ['/api/state', '/api/auth/me', '/api/users']) {
            const body = JSON.stringify((await agent.get(path)).body);
            expect(body).not.toMatch(/passwordHash|admin123|staff123/);
        }
    });

    it('ends the session on logout', async () => {
        const { agent } = await signIn();
        expect((await agent.get('/api/auth/me')).status).toBe(200);
        await agent.post('/api/auth/logout');
        expect((await agent.get('/api/auth/me')).status).toBe(401);
    });

    it('treats SQL in the username or filters as plain text', async () => {
        const res = await request(app).post('/api/auth/login').send({ username: "' OR 1=1 --", password: 'x' });
        expect(res.status).toBe(401);
        const { agent } = await signIn();
        const filtered = await agent.get('/api/dtr').query({ empId: '1 OR 1=1' });
        expect(filtered.body).toEqual([]);
        expect((await first(db, 'SELECT COUNT(*) n FROM employees')).n).toBe(8);
    });

    it('changes a password, signs out old sessions, and accepts only the new one', async () => {
        const { agent } = await signIn('hr.staff', 'staff123');
        expect((await agent.post('/api/auth/password').send({ current: 'bad', next: 'longenough1' })).status).toBe(400);
        expect((await agent.post('/api/auth/password').send({ current: 'staff123', next: 'short' })).status).toBe(400);
        expect((await agent.post('/api/auth/password').send({ current: 'staff123', next: 'longenough1' })).status).toBe(200);
        expect((await agent.get('/api/auth/me')).status).toBe(401);
        expect((await signIn('hr.staff', 'staff123')).res.status).toBe(401);
        expect((await signIn('hr.staff', 'longenough1')).res.status).toBe(200);
    });
});

suite('data parity with the app', () => {
    it('returns the same data the front end seeds with, and passes its validator', async () => {
        const { agent } = await signIn();
        const state = (await agent.get('/api/state')).body;
        const original = seed();
        for (const key of ['departments', 'positions', 'employees', 'leaves', 'dtr', 'payroll', 'dedTypes', 'holidays'])
            expect(state[key]).toHaveLength(original[key].length);
        expect(state.employees[2]).toMatchObject({ first: 'Ana', rhu: true, deptId: 4 });
        expect(state.payroll[0].items).toEqual(original.payroll[0].items);
        expect(isDB(state)).toBe(true);
    });

    it('keeps every column the API accepts in the database', async () => {
        const columns = async (t) => (await rows(db, db.dialect === 'postgres'
            ? 'SELECT column_name AS name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ?'
            : 'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [t])).map((c) => c.name);
        expect(await columns('dtr')).toEqual(expect.arrayContaining(['empId', 'periodId', 'present', 'absent', 'lateMin']));
        expect(await columns('payroll')).toEqual(expect.arrayContaining(['lateDed', 'lateDays', 'items']));
    });
});

suite('roles', () => {
    it('lets HR Staff add and edit employees but not delete them', async () => {
        const { agent } = await signIn('hr.staff', 'staff123');
        expect((await agent.delete('/api/employees/1')).status).toBe(403);
        const created = await agent.post('/api/employees').send({ no: 'EMP-0099', first: 'Test', last: 'Person', deptId: 1, posId: 1, typeId: 1, rhu: false });
        expect(created.status).toBe(201);
        expect((await agent.put(`/api/employees/${created.body.id}`).send({ first: 'Changed' })).body.first).toBe('Changed');
    });

    it('keeps reference data, finalizing and user management for the Administrator', async () => {
        const { agent } = await signIn('hr.staff', 'staff123');
        expect((await agent.post('/api/departments').send({ name: 'New Office' })).status).toBe(403);
        expect((await agent.post('/api/payroll/finalize').send({ periodId: '2026-10-a' })).status).toBe(403);
        expect((await agent.post('/api/users').send({ username: 'x', password: 'longenough1', role: 'HR Staff', name: 'X' })).status).toBe(403);
        expect((await agent.delete('/api/payroll/1')).status).toBe(403);
        expect((await agent.get('/api/departments')).status).toBe(200);
    });

    it('lets the Administrator manage users but keeps one Administrator and its own account', async () => {
        const { agent } = await signIn();
        const created = await agent.post('/api/users').send({ username: 'new.staff', password: 'longenough1', role: 'HR Staff', name: 'New Staff' });
        expect(created.status).toBe(201);
        expect(created.body).not.toHaveProperty('passwordHash');
        expect((await agent.delete('/api/users/1')).status).toBe(409);
        expect((await agent.delete(`/api/users/${created.body.id}`)).status).toBe(200);
    });

    it('does not allow writes to read-only tables', async () => {
        const { agent } = await signIn();
        expect((await agent.post('/api/audit').send({ action: 'fake' })).status).toBe(404);
        expect((await agent.put('/api/payroll/1').send({ net: 1 })).status).toBe(404);
    });
});

suite('validation and rules', () => {
    it('rejects missing, wrongly typed and out-of-list values', async () => {
        const { agent } = await signIn();
        expect((await agent.post('/api/holidays').send({ name: 'No date' })).status).toBe(400);
        expect((await agent.post('/api/holidays').send({ date: '2026-13-45', name: 'Bad' })).status).toBe(400);
        expect((await agent.post('/api/dedTypes').send({ name: 'X', kind: 'weird', value: 1 })).status).toBe(400);
        expect((await agent.post('/api/allowances').send({ name: 'X', monthly: '100' })).status).toBe(400);
    });

    it('ignores fields it does not know, including an attempted id', async () => {
        const { agent } = await signIn();
        const res = await agent.post('/api/departments').send({ id: 999, name: 'Planning', isAdmin: true });
        expect(res.status).toBe(201);
        expect(res.body.id).not.toBe(999);
        expect(res.body).not.toHaveProperty('isAdmin');
    });

    it('turns database rule breaks into clear errors', async () => {
        const { agent } = await signIn();
        expect((await agent.post('/api/departments').send({ name: 'Accounting' })).status).toBe(409);
        expect((await agent.post('/api/dtr').send({ empId: 1, periodId: '2026-10-a', present: 5, absent: 0 })).status).toBe(409);
        expect((await agent.post('/api/leaves').send({ empId: 999, typeId: 1, start: '2026-11-01', end: '2026-11-01', days: 1, filed: '2026-10-30' })).status).toBe(400);
        expect((await agent.delete('/api/departments/1')).status).toBe(400);
    });

    it('keeps days present plus absent within the working days of the period', async () => {
        const { agent } = await signIn();
        const res = await agent.post('/api/dtr').send({ empId: 8, periodId: '2026-10-a', present: 12, absent: 0 });
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/11 working days/);
        expect((await agent.post('/api/dtr').send({ empId: 8, periodId: '2026-10-a', present: 11, absent: 0, lateMin: 20 })).status).toBe(201);
    });

    it('reflects DTR records in payroll', async () => {
        const { agent } = await signIn();
        const payrollOf = () => rows(db, "SELECT * FROM payroll WHERE empId = 1 AND periodId = '2026-11-a'");
        expect(await payrollOf()).toHaveLength(0);
        const created = await agent.post('/api/dtr').send({ empId: 1, periodId: '2026-11-a', present: 5, absent: 0, lateMin: 0 });
        expect(created.status).toBe(201);
        const [added] = await payrollOf();
        expect(added).toMatchObject({ status: 'Processing', daysAbsent: 0 });
        expect((await agent.put(`/api/dtr/${created.body.id}`).send({ present: 3, absent: 2, lateMin: 30 })).status).toBe(200);
        const [changed] = await payrollOf();
        expect(changed.id).toBe(added.id);
        expect(changed.daysAbsent).toBe(2);
        expect(changed.lateMin).toBe(30);
        expect(Number(changed.net)).toBeLessThan(Number(added.net));
        expect((await agent.delete(`/api/dtr/${created.body.id}`)).status).toBe(200);
        expect(await payrollOf()).toHaveLength(0);
    });

    it('removes an employee together with their records', async () => {
        const { agent } = await signIn();
        expect((await agent.delete('/api/employees/3')).status).toBe(200);
        for (const table of ['docs', 'credits', 'leaves', 'dtr', 'payroll', 'education'])
            expect((await first(db, `SELECT COUNT(*) n FROM \`${table}\` WHERE empId = 3`)).n).toBe(0);
    });
});

suite('payroll', () => {
    it('processes new periods with the same numbers as the app calculation', async () => {
        const { agent } = await signIn('hr.staff', 'staff123');
        const initialState = await loadState(db), period = periodById('2026-10-b');
        const missingDtr = missingDtrEmployees(initialState, period.id);
        const blocked = await agent.post('/api/payroll/process').send({ periodId: period.id });
        expect(blocked.status).toBe(409);
        expect(blocked.body.error).toMatch(/missing DTR/);
        for (const employee of missingDtr)
            await run(db, 'INSERT INTO dtr (empId, periodId, present, absent, lateMin) VALUES (?, ?, ?, 0, 0)', [employee.id, period.id, workdays(initialState, period.start, period.end)]);
        const res = await agent.post('/api/payroll/process').send({ periodId: '2026-10-b' });
        expect(res.status).toBe(201);
        expect(res.body.created).toBe(7);
        const state = await loadState(db);
        res.body.records.forEach((r) => {
            const expected = calcPay(state, state.employees.find((e) => e.id === r.empId), period);
            expect(r.net).toBe(expected.net);
            expect(r.lateDed).toBe(expected.lateDed);
            expect(r.items).toEqual(expected.items);
        });
        expect((await agent.post('/api/payroll/process').send({ periodId: '2026-10-b' })).status).toBe(409);
    });

    it('locks a finalized period', async () => {
        const { agent } = await signIn();
        expect((await agent.post('/api/payroll/finalize').send({ periodId: '2026-10-a' })).status).toBe(200);
        expect((await agent.post('/api/payroll').send({ empId: 8, periodId: '2026-10-a' })).status).toBe(409);
        expect((await agent.delete('/api/payroll/1')).status).toBe(409);
        expect((await rows(db, "SELECT status FROM payroll WHERE periodId = '2026-10-a'")).every((r) => r.status === 'Finalized')).toBe(true);
    });

    it('keeps DTR and employees with finalized payroll from being changed or removed', async () => {
        const { agent } = await signIn();
        expect((await agent.post('/api/payroll/finalize').send({ periodId: '2026-10-a' })).status).toBe(200);
        const dtr = (await agent.get('/api/dtr?empId=1')).body[0];
        expect((await agent.put(`/api/dtr/${dtr.id}`).send({ absent: 2 })).status).toBe(409);
        expect((await agent.delete(`/api/dtr/${dtr.id}`)).status).toBe(409);
        expect((await agent.post('/api/dtr').send({ empId: 8, periodId: '2026-10-a', present: 5, absent: 0 })).status).toBe(409);
        expect((await agent.delete('/api/employees/1')).status).toBe(409);
        expect((await agent.get('/api/employees/1')).status).toBe(200);
        expect((await agent.post('/api/dtr').send({ empId: 8, periodId: '2026-11-a', present: 5, absent: 0 })).status).toBe(201);
    });

    it('will not finalize a period that has no records', async () => {
        const { agent } = await signIn();
        expect((await agent.post('/api/payroll/finalize').send({ periodId: '2027-01-a' })).status).toBe(409);
        expect((await agent.post('/api/payroll/process').send({ periodId: 'bogus' })).status).toBe(404);
    });

    it('requires DTR before adding payroll and before finalizing a partial period', async () => {
        const { agent } = await signIn();
        const period = periodById('2026-10-b');
        expect((await agent.post('/api/payroll').send({ empId: 1, periodId: period.id })).status).toBe(409);

        const state = await loadState(db);
        const employee = state.employees.find((e) => e.status === 'Active');
        const created = await agent.post('/api/dtr').send({
            empId: employee.id,
            periodId: period.id,
            present: workdays(state, period.start, period.end),
            absent: 0,
            lateMin: 0,
        });
        expect(created.status).toBe(201);
        const finalized = await agent.post('/api/payroll/finalize').send({ periodId: period.id });
        expect(finalized.status).toBe(409);
        expect(finalized.body.error).toMatch(/missing DTR/);
    });
});

suite('leave decisions', () => {
    it('approves a pending request once and records who decided', async () => {
        const { agent } = await signIn('hr.staff', 'staff123');
        const res = await agent.post('/api/leaves/1/decision').send({ decision: 'Approved', remarks: 'Enjoy' });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ status: 'Approved', approvedBy: 'HR Staff' });
        expect((await first(db, 'SELECT COUNT(*) n FROM leaveApprovals WHERE leaveRequestId = 1')).n).toBe(1);
        expect((await agent.post('/api/leaves/1/decision').send({ decision: 'Rejected' })).status).toBe(409);
        expect((await agent.post('/api/leaves/2/decision').send({ decision: 'Maybe' })).status).toBe(400);
    });
});

suite('audit and browser safety', () => {
    it('writes an audit entry for changes and sign-ins', async () => {
        const { agent } = await signIn();
        await agent.post('/api/holidays').send({ date: '2026-12-08', name: 'Immaculate Conception' });
        const actions = (await agent.get('/api/audit')).body.map((a) => a.action);
        expect(actions).toEqual(expect.arrayContaining(['Signed in', 'Created record']));
    });

    it('refuses changes from other websites and allows the configured one', async () => {
        const { agent } = await signIn();
        const bad = await agent.post('/api/holidays').set('Origin', 'https://evil.example').send({ date: '2026-12-09', name: 'X' });
        expect(bad.status).toBe(403);
        const good = await agent.get('/api/state').set('Origin', 'http://localhost:5173');
        expect(good.headers['access-control-allow-origin']).toBe('http://localhost:5173');
        expect(good.headers['access-control-allow-credentials']).toBe('true');
    });

    it('sends security headers and handles broken JSON', async () => {
        const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"bad');
        expect(res.status).toBe(400);
        expect(res.headers['x-powered-by']).toBeUndefined();
        expect(res.headers['x-content-type-options']).toBe('nosniff');
    });
});
