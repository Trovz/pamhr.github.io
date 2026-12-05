import { describe, expect, it } from 'vitest';
import { diffAppState } from './stateSync';

describe('diffAppState', () => {
    it('sends changed rows and keyed period statuses, not profiles', () => {
        const before = {
            users: [{ id: 8, role: 'HR Staff' }],
            departments: [{ id: 1, name: 'HR' }],
            periodStatus: { '2026-10-a': 'Processing' },
        };
        const after = {
            users: [{ id: 8, role: 'Administrator' }],
            departments: [{ id: 1, name: 'Human Resources' }, { id: 2, name: 'Accounting' }],
            periodStatus: { '2026-10-a': 'Finalized' },
        };

        expect(diffAppState(before, after)).toEqual({
            upserts: {
                departments: [{ id: 1, name: 'Human Resources' }, { id: 2, name: 'Accounting' }],
                periodStatus: [{ periodId: '2026-10-a', status: 'Finalized' }],
            },
            inserts: { departments: [2] },
            deletes: {},
            expected: {
                departments: { '1': { id: 1, name: 'HR' } },
                periodStatus: { '2026-10-a': { periodId: '2026-10-a', status: 'Processing' } },
            },
        });
    });

    it('does not delete append-only history when the UI removes a parent row', () => {
        const before = {
            leaves: [{ id: 1, status: 'Approved' }],
            leaveApprovals: [{ id: 4, leaveRequestId: 1 }],
            audit: [{ id: 7, action: 'Approved leave' }],
        };
        const after = { leaves: [], leaveApprovals: [], audit: [] };

        expect(diffAppState(before, after)).toEqual({
            upserts: {},
            inserts: {},
            deletes: { leaves: [1] },
            expected: { leaves: { '1': { id: 1, status: 'Approved' } } },
        });
    });
});
