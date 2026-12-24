import { expect, it } from 'vitest';
import { secretIn } from './secrets';
it.each([
  'DB_PASSWORD = "hunter22"',
  "db_password: 'hunter22'",
  'const dbPassword = "hunter22";',
  'MYSQL_PASSWORD: hunter22',
  'STRIPE_SECRET=abcd1234',
  "my_api_key = 'abc123'",
  'login("bob", "hunter22")',
  'postgres://bob:hunter22@db.example/x',
  'password: str = "hunter22"',
])('stops at %s', (s) => expect(secretIn(s)).toBe(true));
it.each([
  'token = tokens[i]',
  'password = os.environ["DB_PASSWORD"]',
  'const token = await getToken();',
  'for word in words:\n    total += word.count',
  'connect(host, port)',
  'const key = "size";',
])('lets %s through', (s) => expect(secretIn(s)).toBe(false));
