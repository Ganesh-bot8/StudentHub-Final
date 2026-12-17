import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const sqlHost = process.env['SQL_HOST'];
const sqlDbName = process.env['SQL_DB_NAME'];
const user = process.env['SQL_ADMIN_USER'];
const password = process.env['SQL_ADMIN_PASSWORD'];
const databaseUrl = process.env['DATABASE_URL'];

const dbCredentials =
  sqlHost && sqlDbName && user && password
    ? {
        host: sqlHost,
        user,
        password,
        database: sqlDbName,
        ssl: false as const,
      }
    : databaseUrl
      ? {
          url: databaseUrl,
        }
      : (() => {
          throw new Error(
            'Set SQL_HOST/SQL_DB_NAME/SQL_ADMIN_USER/SQL_ADMIN_PASSWORD or DATABASE_URL.'
          );
        })();

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials,
  verbose: true,
});
