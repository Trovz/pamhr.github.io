import { createClient } from '@supabase/supabase-js';
import { diffAppState } from './stateSync';
import { fetchAllPages } from './paging';

export { diffAppState } from './stateSync';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be configured.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

const DATA_TABLES = [
    'departments', 'types', 'salaryGrades', 'schedules', 'positions',
    'employees', 'docs', 'education', 'eligibility', 'experience',
    'promotions', 'leaveTypes', 'credits', 'leaves', 'leaveApprovals',
    'overtime', 'holidays', 'dtr', 'allowances', 'empAllow', 'loans',
    'dedTypes', 'periodStatus', 'payroll', 'audit',
];
export async function loadAppState() {
    const [profileResult, ...tableResults] = await Promise.all([
        fetchAllPages((from, to) => supabase.from('app_user_profiles').select('id,auth_user_id,username,role,name,email,last_login').order('id').range(from, to)),
        ...DATA_TABLES.map(table => fetchAllPages((from, to) => {
            const query = supabase.from(table).select('*');
            return (table === 'periodStatus' ? query.order('periodId') : query.order('id')).range(from, to);
        })),
    ]);

    if (profileResult.error)
        throw profileResult.error;
    const failedTable = DATA_TABLES.find((table, index) => tableResults[index].error);
    if (failedTable)
        throw new Error(`Could not load ${failedTable}: ${tableResults[DATA_TABLES.indexOf(failedTable)].error.message}`);

    const db = { v: 2 };
    db.users = profileResult.data.map(profile => ({
        id: profile.id,
        authUserId: profile.auth_user_id,
        username: profile.username,
        role: profile.role,
        name: profile.name,
        email: profile.email,
        lastLogin: profile.last_login,
    }));
    DATA_TABLES.forEach((table, index) => {
        const rows = tableResults[index].data;
        if (table === 'periodStatus')
            db.periodStatus = Object.fromEntries(rows.map(row => [row.periodId, row.status]));
        else
            db[table] = rows;
    });
    db.audit.sort((a, b) => b.id - a.id);
    return db;
}

export async function saveAppChanges(changes) {
    if (!Object.keys(changes.upserts).length && !Object.keys(changes.deletes).length)
        return;
    const { error } = await supabase.rpc('apply_app_changes', { p_changes: changes });
    if (error)
        throw error;
}

export async function updateAppUserRole(profileId, role) {
    const { data, error } = await supabase.rpc('update_app_user_role', {
        p_profile_id: profileId,
        p_role: role,
    });
    if (error)
        throw error;
    return data;
}
