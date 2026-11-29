import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { ALL_COLUMNS, BOOLEAN_COLUMNS, JSON_COLUMNS, STATE_ORDER } from './tables.js';

const here = dirname(fileURLToPath(import.meta.url));

export const q = (name) => `\`${name.replace(/`/g, '``')}\``;

export function dbSettings(env = process.env) {
    const settings = { host: '127.0.0.1', port: 3306, user: 'root', password: '', database: 'pamhr' };
    if (env.DATABASE_URL) {
        const url = new URL(env.DATABASE_URL);
        Object.assign(settings, {
            host: url.hostname, port: Number(url.port) || 3306, user: decodeURIComponent(url.username),
            password: decodeURIComponent(url.password), database: decodeURIComponent(url.pathname.slice(1)),
        });
    }
    if (env.DB_HOST) settings.host = env.DB_HOST;
    if (env.DB_PORT) settings.port = Number(env.DB_PORT);
    if (env.DB_USER) settings.user = env.DB_USER;
    if (env.DB_PASSWORD !== undefined) settings.password = env.DB_PASSWORD;
    if (env.DB_NAME) settings.database = env.DB_NAME;
    if (env.DB_SOCKET) {
        settings.socketPath = env.DB_SOCKET;
        delete settings.host;
        delete settings.port;
    }
    if (env.DB_SSL_CA)
        settings.ssl = { ca: readFileSync(env.DB_SSL_CA, 'utf8'), checkServerIdentity: () => undefined };
    else if (env.DB_SSL === '1')
        settings.ssl = { rejectUnauthorized: true };
    settings.connectionLimit = Number(env.DB_POOL) || 10;
    return settings;
}

export async function openDb(env = process.env) {
    const db = mysql.createPool({
        ...dbSettings(env),
        waitForConnections: true,
        charset: 'utf8mb4',
        decimalNumbers: true,
        dateStrings: true,
        timezone: 'Z',
        enableKeepAlive: true,
        connectTimeout: 15000,
    });
    const statements = readFileSync(resolve(here, 'schema.sql'), 'utf8').split(/;\s*(?:\r?\n|$)/).map((s) => s.trim()).filter(Boolean);
    try {
        for (const statement of statements)
            await db.query(statement);
    }
    catch (e) {
        await db.end();
        throw e;
    }
    return db;
}

export const closeDb = (db) => db.end();

export async function rows(db, sql, params = []) {
    return (await db.execute(sql, params))[0];
}

export async function first(db, sql, params = []) {
    return (await rows(db, sql, params))[0];
}

export async function run(db, sql, params = []) {
    return rows(db, sql, params);
}

export async function transaction(db, work) {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const result = await work(conn);
        await conn.commit();
        return result;
    }
    catch (e) {
        await conn.rollback();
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
    (BOOLEAN_COLUMNS[table] || []).forEach((c) => { if (c in out) out[c] = out[c] ? 1 : 0; });
    (JSON_COLUMNS[table] || []).forEach((c) => { if (c in out) out[c] = JSON.stringify(out[c]); });
    return out;
}

export async function insertRow(db, table, row, { withId = false } = {}) {
    const cols = [...(withId ? ['id'] : []), ...ALL_COLUMNS[table]].filter((c) => row[c] !== undefined);
    const data = toDb(table, row);
    const sql = `INSERT INTO ${q(table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
    return (await run(db, sql, cols.map((c) => data[c] ?? null))).insertId;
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
