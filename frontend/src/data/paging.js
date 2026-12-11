// Supabase returns at most 1,000 rows per request. This loads a table page by page
// until a short page tells us there is nothing left, so no record is silently dropped.
export const PAGE_SIZE = 1000;

export async function fetchAllPages(fetchPage, pageSize = PAGE_SIZE) {
    const rows = [];
    for (let from = 0; ; from += pageSize) {
        const { data, error } = await fetchPage(from, from + pageSize - 1);
        if (error)
            return { data: null, error };
        rows.push(...data);
        if (data.length < pageSize)
            return { data: rows, error: null };
    }
}
