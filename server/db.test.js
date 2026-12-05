import { describe, expect, it, vi } from 'vitest';
import { rows } from './db.js';

describe('PostgreSQL query compatibility', () => {
    it('converts MySQL-style identifiers and placeholders', async () => {
        const query = vi.fn(async () => ({ rows: [{ periodId: '2026-10-a' }] }));
        const db = { dialect: 'postgres', query };

        await rows(db, 'SELECT `periodId` FROM `periodStatus` WHERE `periodId` = ?', ['2026-10-a']);

        expect(query).toHaveBeenCalledWith(
            'SELECT "periodId" FROM "periodStatus" WHERE "periodId" = $1',
            ['2026-10-a'],
        );
    });

    it('translates the payroll finalization upsert', async () => {
        const query = vi.fn(async () => ({ rows: [] }));
        const db = { dialect: 'postgres', query };

        await rows(db, "INSERT INTO periodStatus (periodId, status) VALUES (?, 'Finalized') ON DUPLICATE KEY UPDATE status = 'Finalized'", ['2026-10-a']);

        expect(query).toHaveBeenCalledWith(
            'INSERT INTO "periodStatus" ("periodId", status) VALUES ($1, \'Finalized\') ON CONFLICT ("periodId") DO UPDATE SET status = \'Finalized\'',
            ['2026-10-a'],
        );
    });
});
