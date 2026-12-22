import { request } from '@playwright/test';

/** MailHog (native, development SMTP server): web API on :8025. */
export const MAILHOG = process.env.SAWP_MAILHOG ?? 'http://localhost:8025';

type MailHogMessage = {
  ID: string;
  Created: string;
  Content: { Headers: Record<string, string[]>; Body: string };
  MIME?: { Parts?: { Headers: Record<string, string[]>; Body: string }[] } | null;
};

const decodeQuotedPrintable = (s: string) =>
  Buffer.from(
    s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))),
    'latin1',
  ).toString('utf8');

/** The text of a message, whichever transfer encoding MimeKit chose. */
function bodyOf(m: MailHogMessage): string {
  const parts = m.MIME?.Parts?.length ? m.MIME.Parts : [{ Headers: m.Content.Headers, Body: m.Content.Body }];
  return parts
    .map((p) => {
      const enc = (p.Headers['Content-Transfer-Encoding']?.[0] ?? '').toLowerCase();
      if (enc === 'base64') return Buffer.from(p.Body.replace(/\s+/g, ''), 'base64').toString('utf8');
      if (enc === 'quoted-printable') return decodeQuotedPrintable(p.Body);
      return p.Body;
    })
    .join('\n');
}

export async function messagesTo(address: string): Promise<{ subject: string; body: string; created: string }[]> {
  const ctx = await request.newContext({ baseURL: MAILHOG });
  const res = await ctx.get(`/api/v2/search?kind=to&query=${encodeURIComponent(address)}`);
  const data = (await res.json()) as { items: MailHogMessage[] };
  await ctx.dispose();
  return data.items.map((m) => ({
    subject: m.Content.Headers['Subject']?.[0] ?? '',
    body: bodyOf(m),
    created: m.Created,
  }));
}

/** Waits for an email to `address` with a link to /activate, /reset-password or /confirm-email-change and returns that link's path. */
export async function waitForLink(address: string, page: 'activate' | 'reset-password' | 'confirm-email-change', after = 0, timeoutMs = 10_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const msgs = (await messagesTo(address)).filter((m) => Date.parse(m.created) >= after);
    for (const m of msgs) {
      const match = m.body.match(new RegExp(`/${page}\\?token=([A-Za-z0-9_%-]+)`));
      if (match) return `/${page}?token=${match[1]}`;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no ${page} email to ${address}`);
}
