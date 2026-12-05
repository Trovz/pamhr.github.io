const DATA_TABLES = [
    'departments', 'types', 'salaryGrades', 'schedules', 'positions',
    'employees', 'docs', 'education', 'eligibility', 'experience',
    'promotions', 'leaveTypes', 'credits', 'leaves', 'leaveApprovals',
    'overtime', 'holidays', 'dtr', 'allowances', 'empAllow', 'loans',
    'dedTypes', 'periodStatus', 'payroll', 'audit',
];
const APPEND_ONLY_TABLES = new Set(['leaveApprovals', 'audit']);

function tableRows(db, table) {
    if (table === 'periodStatus')
        return Object.entries(db?.periodStatus || {}).map(([periodId, status]) => ({ periodId, status }));
    return db?.[table] || [];
}

export function diffAppState(previous, next) {
    const changes = { upserts: {}, inserts: {}, deletes: {}, expected: {} };
    for (const table of DATA_TABLES) {
        const oldRows = tableRows(previous, table);
        const newRows = tableRows(next, table);
        const oldById = new Map(oldRows.map(row => [table === 'periodStatus' ? row.periodId : row.id, row]));
        const newById = new Map(newRows.map(row => [table === 'periodStatus' ? row.periodId : row.id, row]));
        const upserts = [];
        const inserts = [];
        const expected = {};
        for (const row of newRows) {
            const id = table === 'periodStatus' ? row.periodId : row.id;
            const oldRow = oldById.get(id);
            if (!oldRow) {
                upserts.push(row);
                inserts.push(id);
            }
            else if (JSON.stringify(oldRow) !== JSON.stringify(row)) {
                upserts.push(row);
                expected[String(id)] = oldRow;
            }
        }
        const deletes = APPEND_ONLY_TABLES.has(table)
            ? []
            : [...oldById.keys()].filter(id => !newById.has(id));
        for (const id of deletes)
            expected[String(id)] = oldById.get(id);
        if (upserts.length)
            changes.upserts[table] = upserts;
        if (inserts.length)
            changes.inserts[table] = inserts;
        if (deletes.length)
            changes.deletes[table] = deletes;
        if (Object.keys(expected).length)
            changes.expected[table] = expected;
    }
    return changes;
}
