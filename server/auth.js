import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { first, logAudit, run } from './db.js';
import { HttpError } from './errors.js';
import { bcryptCost } from './setup.js';

export const COOKIE = 'pamhr_session';
const SESSION_HOURS = 8, MAX_FAILURES = 5, LOCK_MINUTES = 15;
let dummyHash;
const dummy = () => (dummyHash ||= bcrypt.hashSync('not-a-real-password', bcryptCost()));
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function parseCookies(header = '') {
    return Object.fromEntries(header.split(';').map((part) => part.trim().split('=')).filter(([k, v]) => k && v !== undefined).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

export function cookieOptions(config) {
    return { httpOnly: true, secure: config.secureCookies, sameSite: config.secureCookies ? 'none' : 'lax', path: '/', maxAge: SESSION_HOURS * 3600 * 1000 };
}

export function publicUser(u) {
    return { id: u.id, username: u.username, role: u.role, name: u.name, email: u.email, lastLogin: u.lastLogin };
}

export async function login(db, config, username, password, res) {
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password)
        throw new HttpError(400, 'Enter your username and password.');
    const user = await first(db, 'SELECT * FROM users WHERE username = ?', [username.trim()]);
    const now = new Date();
    if (user?.lockedUntil && new Date(user.lockedUntil) > now) {
        await logAudit(db, user.username, 'Sign-in blocked (account locked)', 'UserAccount', user.username);
        throw new HttpError(429, `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);
    }
    const ok = (await bcrypt.compare(password, user ? user.passwordHash : dummy())) && Boolean(user);
    if (!ok) {
        if (user) {
            const failures = user.failedAttempts + 1;
            const lockedUntil = failures >= MAX_FAILURES ? new Date(now.getTime() + LOCK_MINUTES * 60000).toISOString() : null;
            await run(db, 'UPDATE users SET failedAttempts = ?, lockedUntil = ? WHERE id = ?', [lockedUntil ? 0 : failures, lockedUntil, user.id]);
            await logAudit(db, user.username, 'Failed sign-in', 'UserAccount', lockedUntil ? 'Account locked' : `Attempt ${failures}`);
        }
        throw new HttpError(401, 'Invalid username or password.');
    }
    await run(db, 'DELETE FROM sessions WHERE expiresAt < ?', [now.toISOString()]);
    const token = randomBytes(32).toString('hex');
    await run(db, 'INSERT INTO sessions (tokenHash, userId, createdAt, expiresAt) VALUES (?, ?, ?, ?)',
        [hashToken(token), user.id, now.toISOString(), new Date(now.getTime() + SESSION_HOURS * 3600 * 1000).toISOString()]);
    await run(db, 'UPDATE users SET failedAttempts = 0, lockedUntil = NULL, lastLogin = ? WHERE id = ?', [now.toISOString(), user.id]);
    await logAudit(db, user.username, 'Signed in', 'UserAccount', user.username);
    res.cookie(COOKIE, token, cookieOptions(config));
    return publicUser({ ...user, lastLogin: now.toISOString() });
}

export async function logout(db, req, res, config) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (token)
        await run(db, 'DELETE FROM sessions WHERE tokenHash = ?', [hashToken(token)]);
    res.clearCookie(COOKIE, { ...cookieOptions(config), maxAge: undefined });
}

export async function sessionUser(db, req) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token)
        return null;
    const row = await first(db, 'SELECT u.*, s.expiresAt FROM sessions s JOIN users u ON u.id = s.userId WHERE s.tokenHash = ?', [hashToken(token)]);
    if (!row || new Date(row.expiresAt) < new Date())
        return null;
    return row;
}

export const requireAuth = (db) => async (req, _res, next) => {
    try {
        const user = await sessionUser(db, req);
        if (!user)
            return next(new HttpError(401, 'Sign in to continue.'));
        req.user = user;
        next();
    }
    catch (e) {
        next(e);
    }
};

export const requireRole = (...roles) => (req, _res, next) => (roles.includes(req.user.role) ? next() : next(new HttpError(403, `Only ${roles.join(' or ')} can do this.`)));

export function checkPasswordRules(password) {
    if (typeof password !== 'string' || password.length < 8)
        throw new HttpError(400, 'Passwords must be at least 8 characters.');
}

export const hashPassword = (password) => bcrypt.hash(password, bcryptCost());
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);
