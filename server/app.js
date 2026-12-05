import express from 'express';
import helmet from 'helmet';
import { calcPay, missingDtrEmployees, payrollSyncPlan, periodById, workdays } from '../src/domain.js';
import { checkPasswordRules, hashPassword, login, logout, publicUser, requireAuth, requireRole, verifyPassword } from './auth.js';
import { allRows, first, getRow, insertRow, listUsers, loadState, logAudit, q, run, transaction, updateRow } from './db.js';
import { HttpError, httpErrorFromDb } from './errors.js';
import { ADMIN, ALL_COLUMNS, STAFF, TABLES } from './tables.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function loadConfig(env = process.env) {
    return {
        origins: (env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4173').split(',').map((o) => o.trim()).filter(Boolean),
        secureCookies: env.NODE_ENV === 'production' || env.SECURE_COOKIES === '1',
    };
}

function clean(table, body, { partial }) {
    if (!body || typeof body !== 'object' || Array.isArray(body))
        throw new HttpError(400, 'Send a JSON object.');
    const out = {};
    for (const [name, def] of Object.entries(TABLES[table].cols)) {
        const value = body[name];
        if (value === undefined) {
            if (def.req && !partial)
                throw new HttpError(400, `${name} is required.`);
            continue;
        }
        if (value === null || value === '') {
            if (def.req)
                throw new HttpError(400, `${name} is required.`);
            out[name] = null;
            continue;
        }
        if (def.t === 'int' && !Number.isInteger(value))
            throw new HttpError(400, `${name} must be a whole number.`);
        if (def.t === 'real' && !(typeof value === 'number' && Number.isFinite(value)))
            throw new HttpError(400, `${name} must be a number.`);
        if (def.t === 'bool' && typeof value !== 'boolean')
            throw new HttpError(400, `${name} must be true or false.`);
        if (['text', 'date', 'time'].includes(def.t) && typeof value !== 'string')
            throw new HttpError(400, `${name} must be text.`);
        if (def.t === 'date' && (!DATE.test(value) || Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())))
            throw new HttpError(400, `${name} must be a date like 2026-10-31.`);
        if (def.t === 'time' && !TIME.test(value))
            throw new HttpError(400, `${name} must be a time like 08:00.`);
        if (def.t === 'text' && value.length > (def.max ?? 1000))
            throw new HttpError(400, `${name} is too long.`);
        if (def.values && !def.values.includes(value))
            throw new HttpError(400, `${name} must be one of: ${def.values.join(', ')}.`);
        out[name] = typeof value === 'string' ? value.trim() : value;
    }
    return out;
}

const describe = (table, row) => row.name || row.title || row.no || row.periodId || row.date || `#${row.id}`;
const wrap = (fn) => (req, res, next) => { Promise.resolve().then(() => fn(req, res, next)).catch(next); };

export function createApp(db, config = loadConfig()) {
    const app = express();
    app.disable('x-powered-by');
    app.use(helmet());
    app.use((req, res, next) => {
        const origin = req.headers.origin;
        if (origin && config.origins.includes(origin)) {
            res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', Vary: 'Origin' });
        }
        if (req.method === 'OPTIONS')
            return res.sendStatus(204);
        if (origin && !config.origins.includes(origin) && req.method !== 'GET')
            return next(new HttpError(403, 'This origin is not allowed.'));
        next();
    });
    app.use(express.json({ limit: '1mb' }));
    app.use((req, _res, next) => {
        if (['POST', 'PUT', 'DELETE'].includes(req.method) && req.headers['content-length'] > 0 && !req.is('application/json'))
            return next(new HttpError(415, 'Send JSON.'));
        next();
    });

    app.get('/api/health', wrap(async (_req, res) => { await run(db, 'SELECT 1'); res.json({ ok: true }); }));
    app.post('/api/auth/login', wrap(async (req, res) => {
        const user = await login(db, config, req.body?.username, req.body?.password, res);
        res.json({ user });
    }));
    app.post('/api/auth/logout', wrap(async (req, res) => { await logout(db, req, res, config); res.json({ ok: true }); }));

    app.use('/api', requireAuth(db));
    app.get('/api/auth/me', (req, res) => res.json({ user: publicUser(req.user) }));
    app.post('/api/auth/password', wrap(async (req, res) => {
        const { current, next } = req.body || {};
        if (!(await verifyPassword(String(current ?? ''), req.user.passwordHash)))
            throw new HttpError(400, 'The current password is incorrect.');
        checkPasswordRules(next);
        await run(db, 'UPDATE users SET passwordHash = ? WHERE id = ?', [await hashPassword(next), req.user.id]);
        await run(db, 'DELETE FROM sessions WHERE userId = ?', [req.user.id]);
        await logAudit(db, req.user.username, 'Changed password', 'UserAccount', req.user.username);
        res.json({ ok: true, message: 'Password updated. Sign in again.' });
    }));
    app.get('/api/state', wrap(async (_req, res) => res.json(await loadState(db))));

    const admin = requireRole(ADMIN);
    app.get('/api/users', admin, wrap(async (_req, res) => res.json(await listUsers(db))));
    app.post('/api/users', admin, wrap(async (req, res) => {
        const { username, password, role, name, email } = req.body || {};
        if (typeof username !== 'string' || typeof name !== 'string' || !username.trim() || !name.trim() || ![ADMIN, STAFF].includes(role))
            throw new HttpError(400, 'Username, name and a valid role are required.');
        if (username.trim().length > 100 || name.trim().length > 255 || (email != null && (typeof email !== 'string' || email.length > 255)))
            throw new HttpError(400, 'Username, name or email is too long.');
        checkPasswordRules(password);
        if (await first(db, 'SELECT 1 FROM users WHERE username = ?', [username.trim()]))
            throw new HttpError(409, 'That username is taken.');
        const inserted = await run(db, `INSERT INTO users (username, passwordHash, role, name, email) VALUES (?, ?, ?, ?, ?)${db.dialect === 'postgres' ? ' RETURNING id' : ''}`, [username.trim(), await hashPassword(password), role, name.trim(), email ?? null]);
        const id = db.dialect === 'postgres' ? inserted.rows[0].id : inserted.insertId;
        await logAudit(db, req.user.username, 'Created user', 'UserAccount', username.trim());
        res.status(201).json(publicUser(await first(db, 'SELECT * FROM users WHERE id = ?', [id])));
    }));
    app.put('/api/users/:id/password', admin, wrap(async (req, res) => {
        checkPasswordRules(req.body?.password);
        const target = await first(db, 'SELECT * FROM users WHERE id = ?', [req.params.id]);
        if (!target)
            throw new HttpError(404, 'User not found.');
        await run(db, 'UPDATE users SET passwordHash = ?, failedAttempts = 0, lockedUntil = NULL WHERE id = ?', [await hashPassword(req.body.password), target.id]);
        await run(db, 'DELETE FROM sessions WHERE userId = ?', [target.id]);
        await logAudit(db, req.user.username, 'Reset password', 'UserAccount', target.username);
        res.json({ ok: true });
    }));
    app.delete('/api/users/:id', admin, wrap(async (req, res) => {
        const target = await first(db, 'SELECT * FROM users WHERE id = ?', [req.params.id]);
        if (!target)
            throw new HttpError(404, 'User not found.');
        if (target.id === req.user.id)
            throw new HttpError(409, 'You cannot delete your own account.');
        if (target.role === ADMIN && (await first(db, "SELECT COUNT(*) n FROM users WHERE role = 'Administrator'")).n < 2)
            throw new HttpError(409, 'At least one Administrator must remain.');
        await run(db, 'DELETE FROM users WHERE id = ?', [target.id]);
        await logAudit(db, req.user.username, 'Deleted user', 'UserAccount', target.username);
        res.json({ ok: true });
    }));

    const periodOr404 = (id) => periodById(id) || (() => { throw new HttpError(404, 'Unknown pay period.'); })();
    const isFinalized = async (periodId) => (await first(db, 'SELECT status FROM periodStatus WHERE periodId = ?', [periodId]))?.status === 'Finalized';
    const addPayroll = (conn, state, emp, period, by) => {
        const r = calcPay(state, emp, period);
        return insertRow(conn, 'payroll', { ...r, status: 'Processing', processedBy: by, processedOn: new Date().toISOString().slice(0, 10) });
    };
    app.post('/api/payroll', wrap(async (req, res) => {
        const state = await loadState(db), period = periodOr404(req.body?.periodId), emp = state.employees.find((e) => e.id === req.body?.empId);
        if (!emp)
            throw new HttpError(404, 'Employee not found.');
        if (await isFinalized(period.id))
            throw new HttpError(409, 'This period is finalized.');
        if (!state.dtr.some((record) => record.empId === emp.id && record.periodId === period.id))
            throw new HttpError(409, 'Add this employee’s DTR for the selected period before creating payroll.');
        if (state.payroll.some((r) => r.empId === emp.id && r.periodId === period.id))
            throw new HttpError(409, 'A payroll record already exists for this employee and period.');
        const id = await addPayroll(db, state, emp, period, req.user.username);
        await logAudit(db, req.user.username, 'Added payroll record', 'Payroll', `${emp.first} ${emp.last}`);
        res.status(201).json(await getRow(db, 'payroll', id));
    }));
    app.post('/api/payroll/process', wrap(async (req, res) => {
        const state = await loadState(db), period = periodOr404(req.body?.periodId);
        if (await isFinalized(period.id))
            throw new HttpError(409, 'This period is finalized.');
        const missingDtr = missingDtrEmployees(state, period.id);
        if (missingDtr.length)
            throw new HttpError(409, `${missingDtr.length} active employee(s) are missing DTR. Complete all DTR records before processing payroll.`);
        const todo = state.employees.filter((e) => e.status === 'Active' && !state.payroll.some((r) => r.empId === e.id && r.periodId === period.id));
        if (!todo.length)
            throw new HttpError(409, 'Every active employee already has a record for this period.');
        await transaction(db, async (conn) => { for (const e of todo) await addPayroll(conn, state, e, period, req.user.username); });
        await logAudit(db, req.user.username, 'Processed payroll', 'Payroll', `${period.label} · ${todo.length} records`);
        res.status(201).json({ created: todo.length, records: (await allRows(db, 'payroll')).filter((r) => r.periodId === period.id) });
    }));
    app.post('/api/payroll/finalize', admin, wrap(async (req, res) => {
        const period = periodOr404(req.body?.periodId);
        const state = await loadState(db), rows = state.payroll.filter((r) => r.periodId === period.id);
        if (!rows.length)
            throw new HttpError(409, 'Process payroll before finalizing.');
        const missingDtr = missingDtrEmployees(state, period.id);
        if (missingDtr.length)
            throw new HttpError(409, `${missingDtr.length} active employee(s) are missing DTR. Complete all DTR records before finalizing payroll.`);
        const missingPayroll = state.employees.filter((e) => e.status === 'Active'
            && !rows.some((r) => r.empId === e.id));
        if (missingPayroll.length || rows.some((r) => !state.dtr.some((d) => d.empId === r.empId && d.periodId === period.id)))
            throw new HttpError(409, 'Every active employee must have a payroll record linked to DTR before finalization.');
        await transaction(db, async (conn) => {
            await run(conn, "UPDATE payroll SET status = 'Finalized' WHERE periodId = ?", [period.id]);
            await run(conn, "INSERT INTO periodStatus (periodId, status) VALUES (?, 'Finalized') ON DUPLICATE KEY UPDATE status = 'Finalized'", [period.id]);
        });
        await logAudit(db, req.user.username, 'Finalized payroll', 'PayrollPeriod', period.label);
        res.json({ ok: true });
    }));
    app.delete('/api/payroll/:id', admin, wrap(async (req, res) => {
        const row = await getRow(db, 'payroll', req.params.id);
        if (!row)
            throw new HttpError(404, 'Record not found.');
        if (await isFinalized(row.periodId))
            throw new HttpError(409, 'Records in a finalized period cannot be removed.');
        await run(db, 'DELETE FROM payroll WHERE id = ?', [row.id]);
        await logAudit(db, req.user.username, 'Removed payroll record', 'Payroll', `#${row.id}`);
        res.json({ ok: true });
    }));
    app.post('/api/leaves/:id/decision', wrap(async (req, res) => {
        const leave = await getRow(db, 'leaves', req.params.id), { decision, remarks } = req.body || {};
        if (!leave)
            throw new HttpError(404, 'Leave request not found.');
        if (!['Approved', 'Rejected'].includes(decision))
            throw new HttpError(400, 'Decision must be Approved or Rejected.');
        if (remarks != null && (typeof remarks !== 'string' || remarks.length > 1000))
            throw new HttpError(400, 'Remarks must be text of at most 1000 characters.');
        if (leave.status !== 'Pending')
            throw new HttpError(409, 'This request was already decided.');
        const today = new Date().toISOString().slice(0, 10);
        await transaction(db, async (conn) => {
            await updateRow(conn, 'leaves', leave.id, { status: decision, approvedBy: req.user.name, approvedOn: today, remarks: remarks ?? '' });
            await insertRow(conn, 'leaveApprovals', { leaveRequestId: leave.id, approvedByUserId: req.user.id, decision, dateActedOn: today, remarks: remarks ?? '' });
        });
        await logAudit(db, req.user.username, `${decision === 'Approved' ? 'Approved' : 'Rejected'} leave request`, 'LeaveApproval', `#${leave.id}`);
        res.json(await getRow(db, 'leaves', leave.id));
    }));

    // Same rule as the app: a DTR change creates, recalculates or removes that employee's Processing payroll.
    const syncPayroll = async (empId, periodId, by) => {
        const plan = payrollSyncPlan(await loadState(db), empId, periodId), today = new Date().toISOString().slice(0, 10);
        if (plan.action === 'create')
            await insertRow(db, 'payroll', { ...plan.values, status: 'Processing', processedBy: by, processedOn: today });
        else if (plan.action === 'update') {
            const { empId: _e, periodId: _p, ...values } = plan.values;
            await updateRow(db, 'payroll', plan.id, { ...values, processedBy: by, processedOn: today });
        }
        else if (plan.action === 'remove')
            await run(db, 'DELETE FROM payroll WHERE id = ?', [plan.id]);
        if (plan.action)
            await logAudit(db, by, plan.action === 'create' ? 'Added payroll record' : plan.action === 'update' ? 'Recalculated payroll' : 'Removed payroll record', 'Payroll', `employee #${empId} ${periodId} (from DTR)`);
    };
    const checkRules = async (table, row, current) => {
        const merged = { ...current, ...row };
        if (table === 'dtr') {
            for (const periodId of new Set([merged.periodId, current.periodId].filter(Boolean)))
                if (await isFinalized(periodId))
                    throw new HttpError(409, 'This period is finalized. DTR records can no longer be changed.');
            const period = periodOr404(merged.periodId), days = workdays(await loadState(db), period.start, period.end);
            if (merged.present + merged.absent > days)
                throw new HttpError(400, `Days present plus absent cannot be more than the ${days} working days in this period.`);
        }
        if (table === 'leaves' && merged.end < merged.start)
            throw new HttpError(400, 'The end date cannot be before the start date.');
    };
    const writable = (table, action) => (req, _res, next) => {
        const cfg = TABLES[table];
        if (!cfg || !cfg.perms[action])
            return next(new HttpError(404, 'Not found.'));
        if (!cfg.perms[action].includes(req.user.role))
            return next(new HttpError(403, `Only ${cfg.perms[action].join(' or ')} can do this.`));
        next();
    };
    const tableOf = (req, _res, next) => (TABLES[req.params.table] ? next() : next(new HttpError(404, 'Not found.')));

    app.get('/api/:table', tableOf, wrap(async (req, res) => {
        const t = req.params.table, filters = Object.entries(req.query).filter(([k]) => ALL_COLUMNS[t].includes(k) || k === 'id');
        const rows = (await allRows(db, t)).filter((r) => filters.every(([k, v]) => String(r[k]) === String(v)));
        res.json(rows);
    }));
    app.get('/api/:table/:id', tableOf, wrap(async (req, res) => {
        const row = await getRow(db, req.params.table, req.params.id);
        if (!row)
            throw new HttpError(404, 'Not found.');
        res.json(row);
    }));
    app.post('/api/:table', tableOf, (req, res, next) => writable(req.params.table, 'create')(req, res, next), wrap(async (req, res) => {
        const t = req.params.table, row = clean(t, req.body, { partial: false });
        await checkRules(t, row, {});
        const id = await insertRow(db, t, row);
        await logAudit(db, req.user.username, 'Created record', t, describe(t, row));
        if (t === 'dtr')
            await syncPayroll(row.empId, row.periodId, req.user.username);
        res.status(201).json(await getRow(db, t, id));
    }));
    app.put('/api/:table/:id', tableOf, (req, res, next) => writable(req.params.table, 'update')(req, res, next), wrap(async (req, res) => {
        const t = req.params.table, current = await getRow(db, t, req.params.id);
        if (!current)
            throw new HttpError(404, 'Not found.');
        const row = clean(t, req.body, { partial: true });
        await checkRules(t, row, current);
        await updateRow(db, t, current.id, row);
        await logAudit(db, req.user.username, 'Updated record', t, describe(t, { ...current, ...row }));
        if (t === 'dtr') {
            const next = { ...current, ...row };
            await syncPayroll(next.empId, next.periodId, req.user.username);
            if (next.empId !== current.empId || next.periodId !== current.periodId)
                await syncPayroll(current.empId, current.periodId, req.user.username);
        }
        res.json(await getRow(db, t, current.id));
    }));
    app.delete('/api/:table/:id', tableOf, (req, res, next) => writable(req.params.table, 'delete')(req, res, next), wrap(async (req, res) => {
        const t = req.params.table, current = await getRow(db, t, req.params.id);
        if (!current)
            throw new HttpError(404, 'Not found.');
        if (t === 'dtr' && await isFinalized(current.periodId))
            throw new HttpError(409, 'This period is finalized. DTR records can no longer be changed.');
        if (t === 'employees' && await first(db, "SELECT 1 FROM payroll WHERE empId = ? AND status = 'Finalized'", [current.id]))
            throw new HttpError(409, 'This employee has finalized payroll. Set the employee to Inactive instead.');
        await run(db, `DELETE FROM ${q(t)} WHERE id = ?`, [current.id]);
        await logAudit(db, req.user.username, 'Deleted record', t, describe(t, current));
        if (t === 'dtr')
            await syncPayroll(current.empId, current.periodId, req.user.username);
        res.json({ ok: true });
    }));

    app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found.')));
    app.use((err, _req, res, _next) => {
        const mapped = err instanceof HttpError ? err : httpErrorFromDb(err);
        if (mapped)
            return res.status(mapped.status).json({ error: mapped.message });
        if (err.type === 'entity.parse.failed')
            return res.status(400).json({ error: 'The request body is not valid JSON.' });
        if (err.type === 'entity.too.large')
            return res.status(413).json({ error: 'The request is too large.' });
        console.error(err);
        res.status(500).json({ error: 'Something went wrong on the server.' });
    });
    return app;
}
