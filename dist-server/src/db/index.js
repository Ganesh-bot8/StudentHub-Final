import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from "./schema.js";
function buildPoolConfig() {
    if (process.env['SQL_HOST']) {
        return {
            host: process.env['SQL_HOST'],
            user: process.env['SQL_USER'],
            password: process.env['SQL_PASSWORD'],
            database: process.env['SQL_DB_NAME'],
            max: 10,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 15000,
        };
    }
    const connectionString = process.env['DATABASE_URL'];
    if (!connectionString) {
        throw new Error('Database configuration missing: set SQL_HOST/SQL_* or DATABASE_URL.');
    }
    const isLocal = connectionString.includes('localhost') ||
        connectionString.includes('127.0.0.1');
    const sslDisabled = process.env['DB_SSL'] === 'false' || isLocal;
    return {
        connectionString,
        ssl: sslDisabled ? false : { rejectUnauthorized: false },
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
    };
}
export const getPool = () => {
    if (!global._postgresPool) {
        global._postgresPool = new Pool(buildPoolConfig());
        global._postgresPool.on('error', (err) => {
            console.error('Unexpected error on idle PostgreSQL pool client:', err);
        });
    }
    return global._postgresPool;
};
export const pool = getPool();
export const db = drizzle(pool, { schema });
export async function checkDatabaseHealth() {
    try {
        await pool.query('SELECT 1');
        return true;
    }
    catch (error) {
        console.error('PostgreSQL health check failed:', error);
        return false;
    }
}
export async function closePool() {
    if (global._postgresPool) {
        await global._postgresPool.end();
        global._postgresPool = undefined;
    }
}
