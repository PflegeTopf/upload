# PflegeTopf · Rechnung hochladen

Statische Seite, über die Anbieter (Pflegedienst, Alltagshilfe) Rechnungen an die App PflegeTopf
schicken. Die Datei wird im Browser verschlüsselt (ECDH P-256, HKDF-SHA256, AES-256-GCM) mit dem
öffentlichen Schlüssel aus dem Link (#…); lesen kann sie nur die App der Person, die den Link
angelegt hat. Der Server speichert nur den verschlüsselten Umschlag.

Diese Seite wird aus dem App-Repository erzeugt (`scripts/upload-seite-veroeffentlichen.sh`);
Änderungen bitte dort.
