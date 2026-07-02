# PRD — Byggkollen (Byggföretags-app)

## Original problem statement
"Bygg en app som är nödvändig för att kunna hålla koll på sitt byggföretag" — svenskt byggföretags-hanteringsapp. Språk: **svenska**.

## User choices
- Funktioner: Projekt (status, adress, tidslinje), Tidrapportering, Material & inköp, Fakturering/offerter, Körjournal, Bilder per projekt — ALLT byggt direkt
- Roller: Admin + anställda. Anställda ser ALLA projekt.
- Inloggning: E-post + lösenord (JWT custom auth)
- Design: "Exklusivt tema" → 6 Glass / Luxe DARK (mörk charcoal + guld, Fraunces + Geist) per /app/design_guidelines.json
- Inga 3:e parts-integrationer (MVP enkel)

## Arkitektur
- Backend: FastAPI + Motor/MongoDB, allt i `/app/backend/server.py`. JWT (pyjwt) + bcrypt. JWT_SECRET i backend/.env.
- Seed: `/app/backend/seed_admin.py` (idempotent) → admin@bygg.se/admin123, erik@bygg.se/erik123 (se /app/memory/test_credentials.md)
- Frontend: Expo Router. `src/theme.ts` (färger/typsnitt), `src/api.ts` (fetch wrapper, token i AsyncStorage), `src/auth.tsx` (AuthProvider), `src/ui.tsx` (Input, GoldButton, Chip, Segmented, EmptyState, ProjectPicker).
- Typsnitt: Fraunces + Geist TTF i assets/fonts (nedladdade från Google Fonts), laddas via expo-font.
- Bilder: base64 i MongoDB (photos collection), expo-image-picker (kamera + galleri, permission-flöde med canAskAgain + Linking.openSettings).

## API endpoints (alla under /api)
- POST /auth/register, /auth/login; GET /auth/me, /users
- GET/POST /projects, GET/PUT/DELETE /projects/{id} (skriv = admin)
- GET/POST /projects/{id}/photos, DELETE /photos/{id}
- GET/POST /time-entries (?mine=true), DELETE /time-entries/{id} — anställd ser bara sina, admin alla
- GET/POST /materials (?project_id=), DELETE /materials/{id}
- GET/POST /invoices (admin skapar), PATCH /invoices/{id}/status, DELETE — nummer OFF-0001/FAK-0001, total beräknas
- GET/POST /trips, DELETE /trips/{id} — anställd ser sina, admin alla
- GET /dashboard — statistik (aktiva projekt, veckotimmar, obetalt, materialkostnad, km/månad, senaste projekt)

## Skärmar
- /login (hero-bild + glaspanel), /register (skapar employee)
- Tabs: Översikt (index), Projekt, Tid, Körjournal, Ekonomi (segmenterad Material | Offerter & Fakturor)
- /project/[id] (hero, status-cykling admin, detaljer, fotogalleri + viewer), /project/form (skapa/redigera, admin), /invoice/new (rader + totalsumma, admin)

## Status
- [x] Fas 1–6: Auth, Projekt+Bilder, Tid, Material, Fakturor/Offerter, Körjournal — byggt
- [ ] E2E-test via testing_agent
- [ ] Användarverifiering

## Framtida idéer (ej byggt)
- PDF-export av fakturor, kartintegration för körjournal, veckorapporter
