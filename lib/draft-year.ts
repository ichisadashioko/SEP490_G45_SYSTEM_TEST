import { expect, type APIRequestContext } from '@playwright/test';

/**
 * An empty Draft school year after the active one: an existing empty Draft is used as it is, otherwise one is made.
 * Returns its id and name, and whether it was made here (then the test deletes it at the end).
 */
export async function emptyDraftYear(office: APIRequestContext): Promise<{ id: number; yearName: string; made: boolean }> {
  const years = ((await (await office.get('/api/classes/school-years')).json()).data ?? []) as {
    id: number; yearName: string; status?: string;
  }[];
  const startOf = (y: { yearName: string }) => Number(y.yearName.slice(0, 4));
  const active = years.find((y) => y.status === 'Active');
  const nextStart = (active ? startOf(active) : 2026) + 1;
  for (const year of years) {
    if (year.status !== 'Draft' || startOf(year) < nextStart) continue;
    const classes = ((await (await office.get(`/api/classes?schoolYearId=${year.id}`)).json()).data ?? []) as unknown[];
    if (classes.length === 0) return { id: year.id, yearName: year.yearName, made: false };
  }
  const taken = new Set(years.map(startOf));
  let start = nextStart;
  while (taken.has(start)) start = start + 1;
  const created = await (await office.post('/api/classes/school-years', {
    data: { yearName: `${start}-${start + 1}`, startDate: `${start}-09-01`, endDate: `${start + 1}-05-31` },
  })).json();
  expect(created.success, JSON.stringify(created)).toBeTruthy();
  return { id: created.data.id, yearName: created.data.yearName, made: true };
}
