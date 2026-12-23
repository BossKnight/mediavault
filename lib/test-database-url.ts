/**
 * Returns the test database URL, or throws. Database tests empty every
 * table, so the name must end in "_test" to keep a development or
 * production database from being wiped by a wrong setting.
 */
export function requireTestDatabaseUrl(value: string | undefined): string {
  if (!value) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Point it at a Postgres database whose name ends in _test (see README).",
    );
  }
  if (!URL.canParse(value)) {
    throw new Error("TEST_DATABASE_URL is not a valid PostgreSQL URL.");
  }
  const databaseName = new URL(value).pathname.slice(1);
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      `Refusing to run database tests against "${databaseName}": every table is emptied, so the name must end in _test.`,
    );
  }
  return value;
}
