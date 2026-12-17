import { dateityp, HOECHSTGROESSE, linkLesen, verschluesseln } from "./krypto.js";

// Server: Supabase-Projekt von PflegeTopf (EU). Der öffentliche Schlüssel ist öffentlich (wie in der App).
const SERVER = "https://ojopsqqxgemjarsvecgy.supabase.co";
const OEFFENTLICHER_SCHLUESSEL = "sb_publishable_1vk3DbH34ZZiDGxzDwC5jA_qyyEpmdS";

const meldung = document.getElementById("meldung");
const link = linkLesen(location.hash);

function zeigen(text, fehler = false) {
  meldung.textContent = text;
  meldung.className = fehler ? "fehler" : "";
}

if (!link) {
  zeigen("Dieser Link ist unvollständig. Bitte lassen Sie sich den Link noch einmal geben.", true);
} else {
  document.getElementById("formular").hidden = false;
  const eingabe = document.getElementById("datei");
  const knopf = document.getElementById("senden");
  const auswahl = document.getElementById("auswahl");
  let datei = null;

  eingabe.addEventListener("change", async () => {
    datei = null;
    knopf.disabled = true;
    zeigen("");
    const gewaehlt = eingabe.files?.[0];
    if (!gewaehlt) return;
    if (gewaehlt.size > HOECHSTGROESSE) return zeigen("Die Datei ist größer als 10 MB.", true);
    const inhalt = new Uint8Array(await gewaehlt.arrayBuffer());
    const typ = dateityp(inhalt);
    if (!typ) return zeigen("Bitte wählen Sie ein PDF, JPG oder PNG.", true);
    datei = { name: gewaehlt.name, typ, inhalt };
    auswahl.textContent = `${gewaehlt.name} (${Math.ceil(gewaehlt.size / 1024)} KB)`;
    knopf.disabled = false;
  });

  knopf.addEventListener("click", async () => {
    if (!datei) return;
    knopf.disabled = true;
    zeigen("Wird verschlüsselt und gesendet …");
    try {
      const umschlag = await verschluesseln(link.schluessel, datei.name.slice(0, 200), datei.typ, datei.inhalt);
      const antwort = await fetch(`${SERVER}/functions/v1/rechnung-hochladen`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: OEFFENTLICHER_SCHLUESSEL },
        body: JSON.stringify({ link: link.id, umschlag }),
        referrerPolicy: "no-referrer",
      });
      if (antwort.ok) {
        zeigen("Danke! Die Rechnung ist angekommen. Sie können eine weitere senden.");
        eingabe.value = "";
        auswahl.textContent = "";
        datei = null;
        return;
      }
      const fehler = await antwort.json().catch(() => ({}));
      zeigen(fehler.error ?? "Das Senden hat nicht geklappt. Bitte versuchen Sie es später noch einmal.", true);
    } catch {
      zeigen("Keine Verbindung zum Server. Bitte versuchen Sie es später noch einmal.", true);
    }
    knopf.disabled = !datei;
  });
}
