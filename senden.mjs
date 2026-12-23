// Schickt an drei zufälligen Tagen pro Woche ein zufälliges Rätsel. Aufruf täglich durch GitHub Actions.
import crypto from 'node:crypto';
import * as webpush from 'web-push';

const { PUSH_CODE, PUSH_CODE_2, KONTAKT_URL, SOFORT } = process.env;
const codes = [['PUSH_CODE', PUSH_CODE], ['PUSH_CODE_2', PUSH_CODE_2]].filter(([, c]) => c?.trim());
if (!codes.length) { console.log('Noch kein Code hinterlegt, nichts zu tun.'); process.exit(0); }

// Drei Tage pro Woche, für jede Woche neu gemischt, aber am selben Tag immer gleich.
export function istTag(datum) {
  const tag = Math.floor(datum.getTime() / 864e5) + 3; // Woche beginnt am Montag
  const woche = Math.floor(tag / 7);
  const rang = i => crypto.createHash('sha256').update(`${woche}-${i}`).digest('hex');
  return [0, 1, 2, 3, 4, 5, 6].sort((a, b) => (rang(a) < rang(b) ? -1 : 1)).slice(0, 3).includes(tag % 7);
}
if (SOFORT !== 'true' && !istTag(new Date())) { console.log('Heute kein Rätsel.'); process.exit(0); }

const pick = a => a[crypto.randomInt(a.length)];
const RAETSEL = [['4', 'ein kleines Bilder-Sudoku'], ['6', 'ein Bilder-Sudoku'], ['0', 'sechs Paare zum Finden'], ['z', 'drei Schlösser zum Knacken'], ['v', 'ein verborgenes Bild']];

// Jedes Handy bekommt sein eigenes Rätsel. Ein Fehler bei einem Handy hält das andere nicht auf.
let fehler = 0;
for (const [secret, text] of codes) {
  let code;
  try {
    code = JSON.parse(Buffer.from(text.trim(), 'base64').toString());
    webpush.setVapidDetails(KONTAKT_URL, code.pub, code.priv);
  } catch {
    console.error(`${secret}: Der hinterlegte Code ist unvollständig. Bitte in der App neu kopieren und ganz einfügen.`);
    fehler++;
    continue;
  }
  const [art, name] = pick(RAETSEL);
  try {
    await webpush.sendNotification(code.abo,
      JSON.stringify({ titel: 'Ein Rätsel wartet', text: `Heute: ${name}.`, ziel: `#raetsel-${art}-abend` }),
      { TTL: 4 * 3600 });
    console.log(`${secret}: Rätsel verschickt.`);
  } catch (e) {
    // Die Adresse des Handys nie ausgeben.
    console.error(`${secret}: ` + ([404, 410].includes(e.statusCode) ? 'Der Code gilt nicht mehr. Bitte in der App neu einschalten und den neuen Code hinterlegen.' : `Versand fehlgeschlagen (Status ${e.statusCode ?? 'unbekannt'}).`));
    fehler++;
  }
}
// Fehler beenden den Lauf rot, GitHub meldet das dann per E-Mail.
if (fehler) process.exit(1);
