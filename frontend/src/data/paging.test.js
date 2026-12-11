import { describe, expect, it } from 'vitest';
import { fetchAllPages } from './paging';

const source = (count) => Array.from({ length: count }, (_, i) => ({ id: i + 1 }));
const pager = (rows) => async (from, to) => ({ data: rows.slice(from, to + 1), error: null });

describe('fetchAllPages', () => {
    it('returns every row when the table is bigger than one page', async () => {
        const { data, error } = await fetchAllPages(pager(source(2500)), 1000);
        expect(error).toBeNull();
        expect(data).toHaveLength(2500);
        expect(data[2499].id).toBe(2500);
    });

    it('handles an exact multiple of the page size and an empty table', async () => {
        expect((await fetchAllPages(pager(source(2000)), 1000)).data).toHaveLength(2000);
        expect((await fetchAllPages(pager([]), 1000)).data).toEqual([]);
    });

    it('asks for each page range once, in order', async () => {
        const ranges = [];
        await fetchAllPages(async (from, to) => { ranges.push([from, to]); return { data: source(from < 2000 ? 1000 : 5), error: null }; }, 1000);
        expect(ranges).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
    });

    it('stops and reports the error if a page fails', async () => {
        const failure = new Error('network');
        const result = await fetchAllPages(async (from) => from === 0 ? { data: source(1000), error: null } : { data: null, error: failure }, 1000);
        expect(result.error).toBe(failure);
        expect(result.data).toBeNull();
    });
});
