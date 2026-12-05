import './env.js';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { seed } from '../src/domain.js';
import { closeDb, first, insertRow, openDb, q, run, transaction } from './db.js';
import { STATE_ORDER } from './tables.js';

export const bcryptCost = () => Number(process.env.BCRYPT_COST) || 12;

export async function seedDatabase(db, { adminPassword, staffPassword } = {}) {
    const data = seed();
    const passwords = { 1: adminPassword, 2: staffPassword };
    const hashes = await Promise.all(data.users.map((u) => bcrypt.hash(passwords[u.id] ?? u.password, bcryptCost())));
    await transaction(db, async (conn) => {
        for (const [i, u] of data.users.entries())
            await run(conn, 'INSERT INTO users (id, username, passwordHash, role, name, email, lastLogin) VALUES (?, ?, ?, ?, ?, ?, ?)', [u.id, u.username, hashes[i], u.role, u.name, u.email ?? null, u.lastLogin ?? null]);
        for (const table of STATE_ORDER)
            for (const row of data[table] || [])
                await insertRow(conn, table, row, { withId: row.id !== undefined });
        if (db.dialect === 'postgres') {
            for (const table of ['users', ...STATE_ORDER]) {
                await run(conn, `SELECT setval(pg_get_serial_sequence(?, 'id'), GREATEST(COALESCE(MAX(id), 1), 1), MAX(id) IS NOT NULL) FROM ${q(table)}`, [q(table).replace(/`/g, '"')]);
            }
        }
    });
}

export async function isSetUp(db) {
    return (await first(db, 'SELECT COUNT(*) AS n FROM users')).n > 0;
}

export async function clearData(db) {
    if (db.dialect === 'postgres') {
        const conn = await db.connect();
        conn.dialect = 'postgres';
        try {
            const tables = STATE_ORDER.concat(['users', 'sessions', 'periodStatus']).map(q).join(', ');
            await run(conn, `TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
        }
        finally {
            conn.release();
        }
        return;
    }
    const conn = await db.getConnection();
    try {
        await conn.query('SET FOREIGN_KEY_CHECKS = 0');
        for (const table of STATE_ORDER.concat(['users', 'sessions', 'periodStatus']))
            await conn.query(`TRUNCATE TABLE ${q(table)}`);
        await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    }
    finally {
        conn.release();
    }
}

async function main() {
    const reset = process.argv.includes('--reset');
    const production = process.env.NODE_ENV === 'production';
    const { ADMIN_PASSWORD: adminPassword, STAFF_PASSWORD: staffPassword } = process.env;
    if (production && (!adminPassword || !staffPassword || adminPassword.length < 8 || staffPassword.length < 8)) {
        console.error('In production, set ADMIN_PASSWORD and STAFF_PASSWORD (at least 8 characters each) before running setup.');
        process.exit(1);
    }
    if (reset && production && process.env.CONFIRM_RESET !== 'yes') {
        console.error('This deletes every record. To continue in production, set CONFIRM_RESET=yes.');
        process.exit(1);
    }
    const db = await openDb();
    try {
        if (reset)
            await clearData(db);
        if (await isSetUp(db)) {
            console.log('Database already has accounts. Use "npm run db:reset" to start over.');
        }
        else {
            await seedDatabase(db, { adminPassword, staffPassword });
            console.log('Database ready: tables created, sample data loaded.');
            console.log(production ? 'Accounts: hr.admin and hr.staff use the passwords you set.' : 'Accounts: hr.admin / admin123 and hr.staff / staff123 (sample passwords, development only).');
        }
    }
    finally {
        await closeDb(db);
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch((e) => {
        console.error(`Setup failed: ${e.code || ''} ${e.message}`.trim());
        process.exit(1);
    });
}
