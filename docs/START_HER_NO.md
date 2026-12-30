# Start her – StockPilot

1. Pakk ut hele ZIP-filen på skrivebordet.
2. Åpne mappen StockPilot og dobbeltklikk på **run-windows.cmd**.
3. Vent på at serveren starter. Node.js 24 eller nyere er nødvendig.
4. Åpne http://localhost:5096. Ikke lukk kommandovinduet.
5. Velg Manager demo eller Warehouse demo.

Frontend er allerede bygget i ZIP-filen. Du trenger ikke installere Vite for å kjøre den ferdige versjonen.

## Last opp til GitHub

Opprett et tomt offentlig repository med navnet **StockPilot-Inventory-Management**. Ikke velg README, gitignore eller lisens ved opprettelsen. Pass på at du kjører Git i selve StockPilot-mappen, ikke i C:\.

```cmd
git init
git branch -M main
git add .
git status
git commit -m "Initial StockPilot inventory portfolio project"
git remote add origin https://github.com/muneer273/StockPilot-Inventory-Management.git
git push -u origin main
```

Kontroller at du ikke deler ekte personopplysninger, databasefiler eller passord. GitHub viser kildekoden; en live demo må publiseres separat. Docker-versjonen er skrivebeskyttet, med fiktive data.

## Forslag til CV

**StockPilot – Inventory Management System (2026)**

KI-assistert fullstack-prosjekt for lagerstyring med produktregister, inn- og utgående varebevegelser, lagerjusteringer, varsler om lav lagerbeholdning, rollebasert tilgang og CSV-rapportering. Transaksjoner i SQLite hindrer inkonsistent lagerbeholdning.

**Teknologi:** React, TypeScript, Node.js, JavaScript, REST API, SQLite, Docker og Playwright.

Legg inn GitHub-lenken etter at repository er lastet opp og kontrollert. Les koden og kjør testene selv før du presenterer prosjektet.
