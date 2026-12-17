// PflegeTopf · Rechnung für einen Upload-Link verschlüsseln (G3)
//
// Ende-zu-Ende: Der öffentliche Schlüssel des Links steht nur im Fragment der Adresse (#…) und erreicht den
// Server nie mit der Datei zusammen im Klartext. Verfahren (gleich in PflegeKit, `Anbieterupload`):
//   ECDH P-256 (Einmalschlüssel × Schlüssel des Links) → HKDF-SHA256 (Salz leer,
//   Info = "PflegeTopf Upload v1" ‖ Einmalschlüssel ‖ Linkschlüssel) → AES-256-GCM (12 Byte Nonce).
// Klartext: 2 Byte Länge (Big Endian) ‖ Kopf als JSON {dateiname, typ} ‖ Datei.

export const INFO = "PflegeTopf Upload v1";

export function base64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

export function base64urlZuBytes(text) {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** Liest „#<uuid>.<base64url Schlüssel>“; `null`, wenn der Link nicht stimmt. */
export function linkLesen(fragment) {
  const treffer = /^#?([0-9a-fA-F-]{36})\.([A-Za-z0-9_-]{80,100})$/.exec(fragment ?? "");
  if (!treffer) return null;
  const schluessel = base64urlZuBytes(treffer[2]);
  if (schluessel.length !== 65 || schluessel[0] !== 4) return null;
  return { id: treffer[1].toLowerCase(), schluessel };
}

function verbinden(...teile) {
  const ergebnis = new Uint8Array(teile.reduce((n, t) => n + t.length, 0));
  let stelle = 0;
  for (const t of teile) {
    ergebnis.set(t, stelle);
    stelle += t.length;
  }
  return ergebnis;
}

/**
 * Verschlüsselt eine Datei für den Link. `einmal` nur für Tests (fester Einmalschlüssel).
 * @returns {Promise<{v: number, epk: string, nonce: string, daten: string}>}
 */
export async function verschluesseln(linkSchluessel, dateiname, typ, inhalt, einmal) {
  const kurve = { name: "ECDH", namedCurve: "P-256" };
  const empfaenger = await crypto.subtle.importKey("raw", linkSchluessel, kurve, false, []);
  const paar = einmal ?? await crypto.subtle.generateKey(kurve, true, ["deriveBits"]);
  const epk = new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey));
  const geteilt = await crypto.subtle.deriveBits({ name: "ECDH", public: empfaenger }, paar.privateKey, 256);
  const hkdf = await crypto.subtle.importKey("raw", geteilt, "HKDF", false, ["deriveKey"]);
  const info = verbinden(new TextEncoder().encode(INFO), epk, linkSchluessel);
  const schluessel = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info }, hkdf, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const kopf = new TextEncoder().encode(JSON.stringify({ dateiname, typ }));
  if (kopf.length > 0xffff) throw new Error("Dateiname zu lang");
  const klartext = verbinden(new Uint8Array([kopf.length >> 8, kopf.length & 0xff]), kopf, inhalt);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const daten = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, schluessel, klartext));
  return { v: 1, epk: base64(epk), nonce: base64(nonce), daten: base64(daten) };
}

/** Prüft den Dateityp am Inhalt: PDF, JPEG oder PNG. */
export function dateityp(inhalt) {
  const kopf = (bytes) => bytes.every((b, i) => inhalt[i] === b);
  if (kopf([0x25, 0x50, 0x44, 0x46])) return "application/pdf";
  if (kopf([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (kopf([0x89, 0x50, 0x4e, 0x47])) return "image/png";
  return null;
}

export const HOECHSTGROESSE = 10 * 1024 * 1024;
