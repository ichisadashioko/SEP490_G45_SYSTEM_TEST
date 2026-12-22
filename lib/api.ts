import { APIRequestContext, request } from '@playwright/test';

export const API = process.env.SAWP_API ?? 'http://localhost:5299';
export const PASSWORD = 'Password@123';

export type Role = 'admin' | 'board1' | 'office1' | 'teacher1' | 'kitchen1' | 'parent1';

/**
 * Sign-in is by email address (OVR-09; there is no username). The specs keep short names for the seeded accounts and
 * map them to their email addresses here; any other value is used as the email address itself.
 */
const SEEDED_EMAIL: Record<string, string> = {
  admin: 'admin@sawp.edu.vn',
  board1: 'hieutruong@sawp.edu.vn',
  office1: 'giaovu@sawp.edu.vn',
  teacher1: 'teacher1@sawp.edu.vn',
  kitchen1: 'kitchen1@sawp.edu.vn',
  parent1: 'parent1@gmail.com', // HS001 (1A), HS031 (1B), HS077 (2A)
  parent2: 'parent2@gmail.com', // HS002 (1A)
  parent3: 'parent3@gmail.com', // HS003 (1A)
};
export const loginName = (name: string) => SEEDED_EMAIL[name] ?? name;

/** Logs in through the API and returns an authenticated request context (for test set-up / verification). */
export async function apiAs(account: string, password = PASSWORD): Promise<APIRequestContext> {
  const anon = await request.newContext({ baseURL: API });
  const res = await anon.post('/api/Auth/login', { data: { email: loginName(account), password } });
  if (!res.ok()) throw new Error(`API login failed for ${account}: ${res.status()}`);
  const body = await res.json();
  const token = body.token ?? body.data?.token ?? body.accessToken;
  await anon.dispose();
  return request.newContext({ baseURL: API, extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
}
