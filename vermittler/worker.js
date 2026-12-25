// Vermittler zwischen den beiden Handys. Er entscheidet nichts und kann nichts lesen:
// Die Handys verschlüsseln alles selbst, hier liegen nur Pakete, bis das andere Handy sie abgeholt hat.
import { DurableObject } from 'cloudflare:workers';

const MAX_ANFRAGE = 20000, MAX_PAKET = 14000, MAX_PAKETE = 300, MAX_AM_TAG = 1500, TAG = 864e5, AUFBEWAHRUNG = 60 * TAG;
// Weckrufe gehen nur an die Push-Dienste der Browser.
const PUSHDIENST = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com)$/;
const KOPF = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const antwort = (o, status = 200) => Response.json(o, { status, headers: KOPF });
const text = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max;

export default {
  async fetch(req, env) {
    if (req.method !== 'POST') return antwort({ ok: false }, 405);
    let o;
    try {
      const roh = await req.text();
      if (roh.length > MAX_ANFRAGE) return antwort({ ok: false }, 413);
      o = JSON.parse(roh);
    } catch { return antwort({ ok: false }, 400); }
    // Der Schlüssel zum Raum steht im Inhalt der Anfrage, damit er in keinem Adressprotokoll auftaucht.
    if (!/^[\w-]{43}$/.test(o?.raum)) return antwort({ ok: false }, 400);
    const raum = env.RAUM.getByName(o.raum);
    if (o.a === 'holen' && ['sie', 'er'].includes(o.ich)) return antwort(await raum.holen(o.ich, Number.isSafeInteger(o.nach) ? o.nach : 0));
    if (o.a === 'weg') return antwort(await raum.weg());
    if (o.a === 'senden' && ['sie', 'er'].includes(o.an) && text(o.id, 40) && text(o.d, MAX_PAKET)) {
      const r = await raum.senden(o.an, o.id, o.d);
      if (!r.ok) return antwort(r, 429);
      if (r.neu && o.push) r.push = await wecken(o.push);
      return antwort(r);
    }
    return antwort({ ok: false }, 400);
  },
};

// Weckruf ohne Inhalt. Das sendende Handy hat ihn schon unterschrieben, hier wird er nur weitergereicht.
async function wecken({ ziel, recht }) {
  try {
    const u = new URL(ziel);
    if (u.protocol !== 'https:' || u.port || !PUSHDIENST.test(u.hostname) || !text(recht, 1000)) return 0;
    const r = await fetch(u, { method: 'POST', redirect: 'manual', headers: { TTL: '86400', Urgency: 'high', Authorization: recht } });
    return r.status;
  } catch { return 0; }
}

export class Raum extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
  }
  tabelle() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS paket (nr INTEGER PRIMARY KEY, an TEXT NOT NULL, id TEXT NOT NULL UNIQUE, d TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS zaehler (eins INTEGER PRIMARY KEY, nr INTEGER, tag INTEGER, anzahl INTEGER, letzte TEXT)');
  }
  leer() { return !this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'zaehler'").toArray().length; }
  async senden(an, id, d) {
    this.tabelle();
    const z = this.sql.exec('SELECT * FROM zaehler').toArray()[0] ?? { nr: 0, tag: 0, anzahl: 0, letzte: '[]' };
    const letzte = JSON.parse(z.letzte), tag = Math.floor(Date.now() / TAG), anzahl = z.tag === tag ? z.anzahl : 0;
    // Kam die Bestätigung beim Handy nicht an, schickt es dasselbe Paket noch einmal.
    if (letzte.includes(id)) return { ok: true, neu: false };
    if (anzahl >= MAX_AM_TAG) return { ok: false };
    // Steigt immer, auch wenn der Raum zwischendurch gelöscht wurde.
    const nr = Math.max(z.nr + 1, Date.now());
    this.sql.exec('INSERT INTO paket (nr, an, id, d) VALUES (?, ?, ?, ?)', nr, an, id, d);
    this.sql.exec('DELETE FROM paket WHERE an = ? AND nr NOT IN (SELECT nr FROM paket WHERE an = ? ORDER BY nr DESC LIMIT ?)', an, an, MAX_PAKETE);
    this.sql.exec('INSERT OR REPLACE INTO zaehler VALUES (1, ?, ?, ?, ?)', nr, tag, anzahl + 1, JSON.stringify([...letzte, id].slice(-50)));
    await this.ctx.storage.setAlarm(Date.now() + AUFBEWAHRUNG);
    return { ok: true, neu: true };
  }
  // „nach“ ist die letzte Nummer, die das Handy sicher verarbeitet hat. Bis dahin wird gelöscht.
  async holen(ich, nach) {
    if (this.leer()) return { ok: true, l: [] };
    this.sql.exec('DELETE FROM paket WHERE an = ? AND nr <= ?', ich, nach);
    return { ok: true, l: this.sql.exec('SELECT nr, d FROM paket WHERE an = ? ORDER BY nr LIMIT 20', ich).toArray() };
  }
  async weg() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); return { ok: true }; }
  async alarm() { await this.weg(); }
}
