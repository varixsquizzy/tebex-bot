# 🤖 Tebex Role Bot – Setup Guide

## Voraussetzungen
- Node.js v18+
- Ein Discord Bot (developer.discord.com)
- Tebex Shop mit Secret Key

---

## 1. Bot erstellen (Discord Developer Portal)

1. Gehe zu https://discord.com/developers/applications → **New Application**
2. Unter **Bot** → **Add Bot** → Token kopieren → in `.env` als `DISCORD_TOKEN`
3. Unter **General Information** → Application ID kopieren → in `.env` als `CLIENT_ID`
4. Unter **Bot** → Folgende **Privileged Gateway Intents** aktivieren:
   - ✅ SERVER MEMBERS INTENT
5. Bot einladen mit diesem Link (CLIENT_ID ersetzen):
   ```
   https://discord.com/api/oauth2/authorize?client_id=CLIENT_ID&permissions=268435456&scope=bot%20applications.commands
   ```
   *(268435456 = Manage Roles Berechtigung)*

---

## 2. Tebex Secret holen

1. Tebex Creator Panel → **Dein Shop** → **Einstellungen** → **API**
2. Den **Secret Key** kopieren → in `.env` als `TEBEX_SECRET`

---

## 3. Rollen-ID holen

1. Discord → Einstellungen → Erweitert → **Entwicklermodus** aktivieren
2. Auf die Rolle rechtsklicken → **ID kopieren** → in `.env` als `ROLE_ID`
3. **Wichtig:** Die Bot-Rolle muss in der Rollenliste **über** der zu vergebenden Rolle liegen!

---

## 4. Installation & Start

```bash
# Abhängigkeiten installieren
npm install

# .env Datei erstellen
cp .env.example .env
# Dann .env mit deinen Daten befüllen

# Slash Commands registrieren (einmalig)
npm run deploy

# Bot starten
npm start
```

---

## 5. Embed posten

Im gewünschten Discord-Channel:
```
/setup-embed
```

---

## Persistenz (optional)

Aktuell werden geclaimente Transaktions-IDs nur im RAM gespeichert.
Bei Bot-Neustart können IDs erneut verwendet werden.

Für dauerhafte Speicherung kannst du eine JSON-Datei nutzen:

```js
const fs = require('fs');
const DB_FILE = './claimed.json';

// Laden beim Start
const claimedTransactions = new Set(
  fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE)) : []
);

// Speichern nach dem Claimen
claimedTransactions.add(txId.toLowerCase());
fs.writeFileSync(DB_FILE, JSON.stringify([...claimedTransactions]));
```

---

## Troubleshooting

| Problem | Lösung |
|---|---|
| `Missing Permissions` beim Rollen vergeben | Bot-Rolle über Ziel-Rolle in der Rollenliste platzieren |
| `404` von Tebex API | Transaktions-ID falsch oder Zahlung nicht im Shop |
| Status nicht `complete` | Zahlung noch ausstehend/rückerstattet |
| Commands nicht sichtbar | `npm run deploy` erneut ausführen, Discord neu starten |
