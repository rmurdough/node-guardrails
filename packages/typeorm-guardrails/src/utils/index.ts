// Public runtime utilities, published via the package's `./utils` subpath
// export. Development helpers (create-rule.ts, rule-tester.ts) stay internal
// and are deliberately not re-exported here.
export { escapeSqlLikeLiteral } from './escape-sql-like-literal.js';
