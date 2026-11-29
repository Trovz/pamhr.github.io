import './env.js';
import { createApp, loadConfig } from './app.js';
import { closeDb, openDb } from './db.js';
import { isSetUp } from './setup.js';

let db;
try {
    db = await openDb();
    if (!(await isSetUp(db))) {
        console.error('The database is empty. Run "npm run db:setup" first.');
        await closeDb(db);
        process.exit(1);
    }
}
catch (e) {
    console.error(`Cannot use the database: ${e.code || ''} ${e.message}`.trim());
    process.exit(1);
}
const port = Number(process.env.PORT) || 3001;
const config = loadConfig();
const server = createApp(db, config).listen(port, () => {
    console.log(`PamHR API listening on port ${port}`);
    console.log(`Allowed origins: ${config.origins.join(', ')}`);
});
const stop = () => server.close(() => closeDb(db).finally(() => process.exit(0)));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
