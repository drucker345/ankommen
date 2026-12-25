// Bereitet das Cloudflare-Konto vor. Die Protokolle sind öffentlich, deshalb keine Kontodaten ausgeben.
import crypto from 'node:crypto';
import fs from 'node:fs';

const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
if (!token) { console.log('Noch kein CLOUDFLARE_API_TOKEN hinterlegt, nichts zu tun.'); process.exit(0); }
const api = async (pfad, init = {}) => {
  const r = await fetch('https://api.cloudflare.com/client/v4' + pfad, { ...init, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } });
  const o = await r.json().catch(() => ({}));
  return { ok: r.ok && o.success, status: r.status, codes: (o.errors ?? []).map(e => e.code).join(', '), result: o.result };
};
const ende = t => { console.log('::error::' + t); process.exit(1); };

let konto = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
if (!konto) {
  const r = await api('/accounts?per_page=5');
  if (!r.ok) ende(`Der Token wurde nicht angenommen (Status ${r.status}, Code ${r.codes}). Bitte neu anlegen und ganz einfügen.`);
  if (r.result.length !== 1) ende('Das Konto ist nicht eindeutig. Bitte zusätzlich CLOUDFLARE_ACCOUNT_ID hinterlegen.');
  konto = r.result[0].id;
}
console.log('::add-mask::' + konto);

let sub = await api(`/accounts/${konto}/workers/subdomain`);
if (!sub.result?.subdomain) {
  const name = 'app-' + crypto.randomBytes(4).toString('hex');
  sub = await api(`/accounts/${konto}/workers/subdomain`, { method: 'PUT', body: JSON.stringify({ subdomain: name }) });
  if (!sub.ok) ende(`Die Adresse ließ sich nicht anlegen (Status ${sub.status}, Code ${sub.codes}). Bitte im Cloudflare-Konto einmal „Workers & Pages“ öffnen.`);
}
console.log(`Adresse: https://ankommen.${sub.result.subdomain}.workers.dev`);
fs.appendFileSync(process.env.GITHUB_ENV, `CLOUDFLARE_ACCOUNT_ID=${konto}\n`);
fs.appendFileSync(process.env.GITHUB_OUTPUT, `bereit=ja\nadresse=https://ankommen.${sub.result.subdomain}.workers.dev\n`);
