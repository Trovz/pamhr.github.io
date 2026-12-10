import { describe, expect, it, vi } from 'vitest';
import { dbSettings, fromDb, rows, toDb } from './db.js';

describe('PostgreSQL query compatibility', () => {
    it('round-trips civil service eligibility fields and not-applicable status', () => {
        const row = {
            empId: 3,
            name: 'Career Service Professional',
            rating: 'N/A',
            date: '2027-01-31',
            place: 'Pamplona, Camarines Sur',
            license: '12345',
            licenseDate: '2027-01-31',
            notApplicable: false,
            documentPath: '3/file.pdf',
            documentName: 'certificate.pdf',
            documentMime: 'application/pdf',
        };
        const stored = toDb('eligibility', row);

        expect(fromDb('eligibility', stored)).toMatchObject(row);
        expect(fromDb('eligibility', toDb('eligibility', { notApplicable: true })).notApplicable).toBe(true);
    });

    it('round-trips JSON DTR day details', () => {
        const days = [{ date: '2026-11-03', status: 'Present', amIn: '08:05' }];
        const stored = toDb('dtr', { days });

        expect(stored.days).toBe(JSON.stringify(days));
        expect(fromDb('dtr', { days: stored.days }).days).toEqual(days);
    });

    it('requires a PostgreSQL connection URI', () => {
        expect(() => dbSettings({})).toThrow('DATABASE_URL must be set');
        expect(() => dbSettings({ DATABASE_URL: 'mysql://localhost/pamhr' })).toThrow('postgres:// or postgresql://');
    });

    it('quotes camel-case identifiers and converts placeholders', async () => {
        const query = vi.fn(async () => ({ rows: [{ periodId: '2026-10-a' }] }));
        const db = { query };

        await rows(db, 'SELECT periodId FROM periodStatus WHERE periodId = ?', ['2026-10-a']);

        expect(query).toHaveBeenCalledWith(
            'SELECT "periodId" FROM "periodStatus" WHERE "periodId" = $1',
            ['2026-10-a'],
        );
    });

    it('keeps PostgreSQL upserts and converts their placeholders', async () => {
        const query = vi.fn(async () => ({ rows: [] }));
        const db = { query };

        await rows(db, 'INSERT INTO periodStatus (periodId, status) VALUES (?, ?) ON CONFLICT ("periodId") DO UPDATE SET status = EXCLUDED.status', ['2026-10-a', 'Finalized']);

        expect(query).toHaveBeenCalledWith(
            'INSERT INTO "periodStatus" ("periodId", status) VALUES ($1, $2) ON CONFLICT ("periodId") DO UPDATE SET status = EXCLUDED.status',
            ['2026-10-a', 'Finalized'],
        );
    });
});
