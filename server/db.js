import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import pg from 'pg';
import { ALL_COLUMNS, BOOLEAN_COLUMNS, JSON_COLUMNS, STATE_ORDER } from './tables.js';

const here = dirname(fileURLToPath(import.meta.url));
const { Pool, types } = pg;
types.setTypeParser(20, Number);
types.setTypeParser(1700, Number);

export const q = (name) => `\`${name.replace(/`/g, '``')}\``;

export function dbSettings(env = process.env) {
    if (env.DATABASE_URL?.startsWith('postgres://') || env.DATABASE_URL?.startsWith('postgresql://')) {
        return {
            connectionString: env.DATABASE_URL,
            ...(env.DB_SSL === '1' ? { ssl: { rejectUnauthorized: true } } : {}),
            max: Number(env.DB_POOL) || 10,
            connectionTimeoutMillis: 15000,
        };
    }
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
    const isPostgres = env.DATABASE_URL?.startsWith('postgres://') || env.DATABASE_URL?.startsWith('postgresql://');
    const db = isPostgres
        ? Object.assign(new Pool(dbSettings(env)), { dialect: 'postgres' })
        : Object.assign(mysql.createPool({
            ...dbSettings(env),
            waitForConnections: true,
            charset: 'utf8mb4',
            decimalNumbers: true,
            dateStrings: true,
            timezone: 'Z',
            enableKeepAlive: true,
            connectTimeout: 15000,
        }), { dialect: 'mysql' });
    const schemaFile = isPostgres ? 'schema.postgres.sql' : 'schema.sql';
    const statements = readFileSync(resolve(here, schemaFile), 'utf8').split(/;\s*(?:\r?\n|$)/).map((s) => s.trim()).filter(Boolean);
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
    const conflictSql = sql.replace(
        /ON DUPLICATE KEY UPDATE\s+(\w+)\s*=\s*('[^']*'|[A-Za-z0-9_]+)/i,
        'ON CONFLICT ("periodId") DO UPDATE SET $1 = $2',
    );
    let result = '';
    let quote = null;
    let parameter = 0;
    for (let i = 0; i < conflictSql.length; i++) {
        const char = conflictSql[i];
        if (quote) {
            result += char;
            if (char === quote) {
                if (conflictSql[i + 1] === quote) result += conflictSql[++i];
                else quote = null;
            }
            continue;
        }
        if (char === "'" || char === '"') {
            quote = char;
            result += char;
            continue;
        }
        if (char === '`') {
            const end = conflictSql.indexOf('`', i + 1);
            if (end === -1) throw new Error('Unclosed quoted identifier in SQL statement.');
            result += `"${conflictSql.slice(i + 1, end).replace(/"/g, '""')}"`;
            i = end;
            continue;
        }
        if (char === '?') {
            result += `$${++parameter}`;
            continue;
        }
        if (/[A-Za-z_]/.test(char)) {
            let end = i + 1;
            while (end < conflictSql.length && /[A-Za-z0-9_$]/.test(conflictSql[end])) end++;
            const word = conflictSql.slice(i, end);
            result += /[A-Z]/.test(word) && /[a-z]/.test(word) ? `"${word}"` : word;
            i = end - 1;
            continue;
        }
        result += char;
    }
    return result;
}

function query(db, sql, params) {
    if (db.dialect === 'postgres')
        return db.query(postgresSql(sql), params);
    return db.execute(sql, params);
}

export async function rows(db, sql, params = []) {
    const result = await query(db, sql, params);
    return db.dialect === 'postgres' ? result.rows : result[0];
}

export async function first(db, sql, params = []) {
    return (await rows(db, sql, params))[0];
}

export async function run(db, sql, params = []) {
    if (db.dialect === 'postgres')
        return query(db, sql, params);
    return (await query(db, sql, params))[0];
}

export async function transaction(db, work) {
    const conn = db.dialect === 'postgres' ? await db.connect() : await db.getConnection();
    conn.dialect = db.dialect;
    try {
        if (db.dialect === 'postgres') await conn.query('BEGIN');
        else await conn.beginTransaction();
        const result = await work(conn);
        if (db.dialect === 'postgres') await conn.query('COMMIT');
        else await conn.commit();
        return result;
    }
    catch (e) {
        if (db.dialect === 'postgres') await conn.query('ROLLBACK');
        else await conn.rollback();
        throw e;
    }
    finally {
        if (db.dialect === 'postgres') conn.release();
        else conn.release();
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
    const returning = db.dialect === 'postgres' ? ' RETURNING id' : '';
    const result = await run(db, `INSERT INTO ${q(table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})${returning}`, cols.map((c) => data[c] ?? null));
    return db.dialect === 'postgres' ? result.rows[0]?.id : result.insertId;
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

export const listUsers = (db) => rows(db, 'SELECT id, username, role, name, email, `lastLogin` FROM users ORDER BY id');

export async function loadState(db) {
    const state = { v: 2 };
    const tables = await Promise.all(STATE_ORDER.map((table) => allRows(db, table)));
    STATE_ORDER.forEach((table, i) => { state[table] = tables[i]; });
    state.users = await listUsers(db);
    state.periodStatus = Object.fromEntries((await rows(db, 'SELECT `periodId`, status FROM `periodStatus`')).map((r) => [r.periodId, r.status]));
    return state;
}

export async function logAudit(db, user, action, table, detail = '') {
    await insertRow(db, 'audit', {
        ts: new Date().toISOString(), user: String(user).slice(0, 100), action: String(action).slice(0, 255),
        table: table == null ? null : String(table).slice(0, 100), detail: String(detail).slice(0, 1000),
    });
}
