// Prüft nach dem Veröffentlichen den echten Dienst mit einem zufälligen Raum, der danach gelöscht wird.
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const adresse = process.env.ADRESSE, raum = crypto.randomBytes(32).toString('base64url');
const ruf = async o => {
  const r = await fetch(adresse, { method: 'POST', headers: { Origin: 'https://drucker345.github.io' }, body: JSON.stringify({ raum, ...o }) });
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  return { status: r.status, ...await r.json() };
};
// Eine neue Adresse braucht beim ersten Mal etwas, bis sie überall bekannt ist.
for (let i = 1; ; i++) {
  try { assert.equal((await ruf({ a: 'holen', ich: 'sie', nach: 0 })).status, 200); break; } catch (e) {
    if (i === 20) throw e;
    await new Promise(r => setTimeout(r, 6000));
  }
}
// Mit ungültiger Zieladresse: Der Push-Dienst muss antworten, zugestellt wird nichts.
const s = await ruf({ a: 'senden', an: 'sie', id: 'probe', d: 'x', push: { ziel: 'https://fcm.googleapis.com/fcm/send/probe', recht: 'vapid t=x, k=x' } });
assert.equal(s.neu, true); assert.ok(s.push >= 400, 'Push-Dienst nicht erreichbar');
assert.equal((await ruf({ a: 'senden', an: 'sie', id: 'probe', d: 'x' })).neu, false);
const { l } = await ruf({ a: 'holen', ich: 'sie', nach: 0 });
assert.equal(l.length, 1); assert.equal(l[0].d, 'x');
assert.equal((await ruf({ a: 'holen', ich: 'sie', nach: l[0].nr })).l.length, 0);
// Sprachnachrichten sind groß und kommen in mehreren Schüben zurück.
const gross = 'x'.repeat(250000);
for (let i = 0; i < 5; i++) assert.equal((await ruf({ a: 'senden', an: 'er', id: 'gross' + i, d: gross })).neu, true);
const t1 = await ruf({ a: 'holen', ich: 'er', nach: 0 });
assert.equal(t1.mehr, true); assert.equal(t1.l.length, 4); assert.equal(t1.l[0].d.length, 250000);
const t2 = await ruf({ a: 'holen', ich: 'er', nach: t1.l.at(-1).nr });
assert.equal(t2.mehr, false); assert.equal(t2.l.length, 1);
assert.equal((await ruf({ a: 'weg' })).ok, true);
assert.equal((await ruf({ a: 'quatsch' })).status, 400);
// Vorwarnung eintragen und wieder löschen, ohne dass etwas verschickt wird.
assert.equal((await ruf({ a: 'wecker', ziel: 'https://fcm.googleapis.com/fcm/send/probe', l: [{ um: Date.now() + 36e5, recht: 'x', p: 'x' }] })).ok, true);
assert.equal((await ruf({ a: 'wecker', ziel: 'https://example.com/', l: [{ um: Date.now() + 36e5, recht: 'x', p: 'x' }] })).status, 400);
assert.equal((await ruf({ a: 'wecker', l: [] })).ok, true);
console.log(`Der Dienst arbeitet. Antwort des Push-Dienstes auf die Probe: ${s.push}`);
