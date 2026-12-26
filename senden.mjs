// Schickt täglich zwei Nachrichten: morgens, was heute ansteht, abends ein Spiel. Aufruf durch GitHub Actions.
// Der Plan selbst liegt nur auf dem Handy. Hier geht nur das Signal raus, den Text für morgens baut das Handy.
import crypto from 'node:crypto';
import * as webpush from 'web-push';

const { PUSH_CODE, PUSH_CODE_2, KONTAKT_URL, SOFORT, ART, NUR_PLAN } = process.env;
const ZONE = 'Europe/Copenhagen'; // gleiche Uhrzeit wie Berlin, Sommerzeit inbegriffen
const FENSTER = { morgen: [7 * 60 + 5, 7 * 60 + 20], abend: [19 * 60 + 5, 19 * 60 + 25] }; // Minuten seit Mitternacht
const SPAETESTENS = 90; // So viele Minuten nach dem Fenster geht eine verspätete Nachricht noch raus.

const minute = () => {
  const t = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map(p => [p.type, p.value]));
  return +t.hour * 60 + +t.minute + +t.second / 60;
};
const uhr = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const art = ART === 'morgen' || ART === 'abend' ? ART : minute() < 12 * 60 ? 'morgen' : 'abend';

const codes = [['PUSH_CODE', PUSH_CODE], ['PUSH_CODE_2', PUSH_CODE_2]].filter(([, c]) => c?.trim());
if (!codes.length) { console.log('Noch kein Code hinterlegt, nichts zu tun.'); process.exit(0); }

// GitHub startet Zeitpläne oft verspätet. Der Lauf beginnt deshalb früh und wartet hier auf die zufällige Uhrzeit.
if (SOFORT !== 'true') {
  const [von, bis] = FENSTER[art], jetzt = minute();
  if (jetzt > bis + SPAETESTENS) { console.log(`Zu spät gestartet (${uhr(jetzt)}), heute keine Nachricht.`); process.exit(0); }
  const ziel = von + crypto.randomInt((bis - von) * 60) / 60, warten = Math.max(0, ziel - jetzt);
  console.log(warten ? `Geplant für ${uhr(ziel)} Uhr.` : `Verspätet gestartet, Versand sofort um ${uhr(jetzt)} Uhr.`);
  if (NUR_PLAN === 'true') process.exit(0);
  await new Promise(r => setTimeout(r, warten * 6e4));
}

const pick = a => a[crypto.randomInt(a.length)];
const RAETSEL = [['4', 'ein kleines Bilder-Sudoku'], ['6', 'ein Bilder-Sudoku'], ['0', 'sechs Paare zum Finden'], ['z', 'drei Schlösser zum Knacken'], ['v', 'ein verborgenes Bild'], ['l', 'ein Labyrinth mit verschlossener Tür'], ['k', 'der richtige Schlüssel zum Schloss'], ['c', 'eine Lichterkette zum Verbinden'], ['w', 'sechs versteckte Wörter'], ['a', 'drei Wörter mit gleichem Anfang und Ende'], ['s', 'ein kleiner Buchstabensalat'], ['t', 'Titel von „Die drei Detektive“ ergänzen'], ['g', 'eine Geheimschrift der drei Detektive'], ['d', 'ein kleiner Fall für die drei Detektive'], ['o', 'eine Okarina-Melodie zum Nachspielen'], ['f', 'ein Tempelraum voller Fackeln'], ['h', 'drei kleine Rätsel aus dem alten Königreich']];
const inhalt = () => {
  if (art === 'morgen') return { art, titel: 'Guten Morgen', text: 'Schau, was heute ansteht.', ziel: '#heute' };
  const [r, name] = pick(RAETSEL);
  return { art, titel: 'Ein kleines Spiel wartet', text: `Heute: ${name}. Danach siehst du, was heute noch ansteht.`, ziel: `#raetsel-${r}-abend` };
};

// Jedes Handy bekommt seine eigene Nachricht. Ein Fehler bei einem Handy hält das andere nicht auf.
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
  try {
    await webpush.sendNotification(code.abo, JSON.stringify(inhalt()), { TTL: 3 * 3600, urgency: 'high' });
    console.log(`${secret}: ${art === 'morgen' ? 'Morgennachricht' : 'Abendspiel'} verschickt um ${uhr(minute())} Uhr.`);
  } catch (e) {
    // Die Adresse des Handys nie ausgeben.
    console.error(`${secret}: ` + ([404, 410].includes(e.statusCode) ? 'Der Code gilt nicht mehr. Bitte in der App neu einschalten und den neuen Code hinterlegen.' : `Versand fehlgeschlagen (Status ${e.statusCode ?? 'unbekannt'}).`));
    fehler++;
  }
}
// Fehler beenden den Lauf rot, GitHub meldet das dann per E-Mail.
if (fehler) process.exit(1);
