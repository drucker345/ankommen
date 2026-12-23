// Schickt an drei zufälligen Tagen pro Woche ein zufälliges Rätsel. Aufruf täglich durch GitHub Actions.
import crypto from 'node:crypto';
import * as webpush from 'web-push';

const { PUSH_CODE, KONTAKT_URL, SOFORT } = process.env;
if (!PUSH_CODE) { console.log('Noch kein Code hinterlegt, nichts zu tun.'); process.exit(0); }

// Drei Tage pro Woche, für jede Woche neu gemischt, aber am selben Tag immer gleich.
export function istTag(datum) {
  const tag = Math.floor(datum.getTime() / 864e5) + 3; // Woche beginnt am Montag
  const woche = Math.floor(tag / 7);
  const rang = i => crypto.createHash('sha256').update(`${woche}-${i}`).digest('hex');
  return [0, 1, 2, 3, 4, 5, 6].sort((a, b) => (rang(a) < rang(b) ? -1 : 1)).slice(0, 3).includes(tag % 7);
}
if (SOFORT !== 'true' && !istTag(new Date())) { console.log('Heute kein Rätsel.'); process.exit(0); }

const pick = a => a[crypto.randomInt(a.length)];
const [art, name] = pick([['4', 'ein kleines Bilder-Sudoku'], ['6', 'ein mittleres Bilder-Sudoku'], ['9', 'ein großes Bilder-Sudoku'], ['0', 'sechs Paare zum Finden']]);
const [thema, ort] = pick([['abend', 'Abend'], ['meer', 'Meer'], ['garten', 'Garten'], ['katze', 'Katzen']]);

let code;
try {
  code = JSON.parse(Buffer.from(PUSH_CODE.trim(), 'base64').toString());
  webpush.setVapidDetails(KONTAKT_URL, code.pub, code.priv);
} catch {
  console.error('Der hinterlegte Code ist unvollständig. Bitte in der App neu kopieren und ganz einfügen.');
  process.exit(1);
}
try {
  await webpush.sendNotification(code.abo,
    JSON.stringify({ titel: 'Ein Rätsel wartet', text: `Heute: ${name}, Thema ${ort}.`, ziel: `#raetsel-${art}-${thema}` }),
    { TTL: 4 * 3600 });
  console.log('Rätsel verschickt.');
} catch (e) {
  // Fehler beenden den Lauf rot, GitHub meldet das dann per E-Mail. Die Adresse des Handys nie ausgeben.
  console.error([404, 410].includes(e.statusCode) ? 'Der Code gilt nicht mehr. Bitte in der App neu einschalten und den neuen Code hinterlegen.' : `Versand fehlgeschlagen (Status ${e.statusCode ?? 'unbekannt'}).`);
  process.exit(1);
}
