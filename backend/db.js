import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { ALL_COLUMNS, BOOLEAN_COLUMNS, JSON_COLUMNS, STATE_ORDER } from './tables.js';

const here = dirname(fileURLToPath(import.meta.url));
const { Pool, types } = pg;
types.setTypeParser(20, Number);
types.setTypeParser(1700, Number);

export const q = (name) => `"${name.replace(/"/g, '""')}"`;

export function dbSettings(env = process.env) {
    if (!env.DATABASE_URL)
        throw new Error('DATABASE_URL must be set to a PostgreSQL connection URI.');
    const protocol = new URL(env.DATABASE_URL).protocol;
    if (!['postgres:', 'postgresql:'].includes(protocol))
        throw new Error('DATABASE_URL must use the postgres:// or postgresql:// scheme.');
    return {
        connectionString: env.DATABASE_URL,
        ...(env.DB_SSL === '1' ? { ssl: { rejectUnauthorized: true } } : {}),
        max: Number(env.DB_POOL) || 10,
        connectionTimeoutMillis: 15000,
    };
}

export async function openDb(env = process.env) {
    const db = new Pool(dbSettings(env));
    const statements = readFileSync(resolve(here, 'schema.postgres.sql'), 'utf8').split(/;\s*(?:\r?\n|$)/).map((s) => s.trim()).filter(Boolean);
    try {
        for (const statement of statements)
            await run(db, statement);
    }
    catch (e) {
        await db.end();
        throw e;
    }
    return db;
}

export const closeDb = (db) => db.end();

function postgresSql(sql) {
    let result = '';
    let quote = null;
    let parameter = 0;
    for (let i = 0; i < sql.length; i++) {
        const char = sql[i];
        if (quote) {
            result += char;
            if (char === quote) {
                if (sql[i + 1] === quote) result += sql[++i];
                else quote = null;
            }
            continue;
        }
        if (char === "'" || char === '"') {
            quote = char;
            result += char;
            continue;
        }
        if (char === '?') {
            result += `$${++parameter}`;
            continue;
        }
        if (/[A-Za-z_]/.test(char)) {
            let end = i + 1;
            while (end < sql.length && /[A-Za-z0-9_$]/.test(sql[end])) end++;
            const word = sql.slice(i, end);
            result += /[A-Z]/.test(word) && /[a-z]/.test(word) ? `"${word}"` : word;
            i = end - 1;
            continue;
        }
        result += char;
    }
    return result;
}

function query(db, sql, params) {
    return db.query(postgresSql(sql), params);
}

export async function rows(db, sql, params = []) {
    return (await query(db, sql, params)).rows;
}

export async function first(db, sql, params = []) {
    return (await rows(db, sql, params))[0];
}

export async function run(db, sql, params = []) {
    return query(db, sql, params);
}

export async function transaction(db, work) {
    const conn = await db.connect();
    try {
        await conn.query('BEGIN');
        const result = await work(conn);
        await conn.query('COMMIT');
        return result;
    }
    catch (e) {
        await conn.query('ROLLBACK');
        throw e;
    }
    finally {
        conn.release();
    }
}

export function fromDb(table, row) {
    const out = { ...row };
    (BOOLEAN_COLUMNS[table] || []).forEach((c) => { out[c] = Boolean(out[c]); });
    (JSON_COLUMNS[table] || []).forEach((c) => { out[c] = typeof out[c] === 'string' ? JSON.parse(out[c] || '[]') : out[c] ?? []; });
    return out;
}

export function toDb(table, row) {
    const out = { ...row };
    (BOOLEAN_COLUMNS[table] || []).forEach((c) => { if (c in out) out[c] = Boolean(out[c]); });
    (JSON_COLUMNS[table] || []).forEach((c) => { if (c in out) out[c] = JSON.stringify(out[c]); });
    return out;
}

export async function insertRow(db, table, row, { withId = false } = {}) {
    const cols = [...(withId ? ['id'] : []), ...ALL_COLUMNS[table]].filter((c) => row[c] !== undefined);
    const data = toDb(table, row);
    const result = await run(db, `INSERT INTO ${q(table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) RETURNING id`, cols.map((c) => data[c] ?? null));
    return result.rows[0]?.id;
}

export async function updateRow(db, table, id, changes) {
    const cols = Object.keys(changes).filter((c) => ALL_COLUMNS[table].includes(c));
    if (!cols.length)
        return;
    const data = toDb(table, changes);
    await run(db, `UPDATE ${q(table)} SET ${cols.map((c) => `${q(c)} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => data[c] ?? null), id]);
}

export async function getRow(db, table, id) {
    const row = await first(db, `SELECT * FROM ${q(table)} WHERE id = ?`, [id]);
    return row ? fromDb(table, row) : null;
}

export async function allRows(db, table) {
    const order = table === 'audit' ? 'ORDER BY ts DESC, id DESC' : 'ORDER BY id';
    return (await rows(db, `SELECT * FROM ${q(table)} ${order}`)).map((r) => fromDb(table, r));
}

export const listUsers = (db) => rows(db, 'SELECT id, username, role, name, email, lastLogin FROM users ORDER BY id');

export async function loadState(db) {
    const state = { v: 2 };
    const tables = await Promise.all(STATE_ORDER.map((table) => allRows(db, table)));
    STATE_ORDER.forEach((table, i) => { state[table] = tables[i]; });
    state.users = await listUsers(db);
    state.periodStatus = Object.fromEntries((await rows(db, 'SELECT periodId, status FROM periodStatus')).map((r) => [r.periodId, r.status]));
    return state;
}

export async function logAudit(db, user, action, table, detail = '') {
    await insertRow(db, 'audit', {
        ts: new Date().toISOString(), user: String(user).slice(0, 100), action: String(action).slice(0, 255),
        table: table == null ? null : String(table).slice(0, 100), detail: String(detail).slice(0, 1000),
    });
}
