# Krevta

Auto repair shop in Krevta: customers, vehicles with photo and plate, work orders with labor and parts, quotes the customer approves through a signed public link, parts stock with automatic deduction, bay and mechanic scheduling, charging in 1–12 installments (partial amounts allowed) and receipts.

![Krevta shop floor landing](capturas/landing-1440.png)
![Krevta mobile landing](capturas/landing-390.png)
![Orders with the order inspector](capturas/ordens-1440.png)
![Orders on mobile](capturas/ordens-390.png)

## Features

- Register customers and vehicles (photo, plate in old or Mercosur format, mileage) and see each vehicle's full history.
- Open a work order, add labor and parts from stock, set discount, mechanic, bay and promised time. The order inspector opens in tabs (summary and order) and highlights the next action.
- Send the quote as a signed link (7 days); the customer approves or declines without an account, and the decision is recorded with name and time.
- Start the job and parts leave stock automatically; cancelling returns them. Stock never goes negative.
- Schedule bays and mechanics with conflict detection.
- Charge the order balance in full or in part: cash/card/Pix/transfer registered at the shop, or Pix copy-and-paste, Stripe and Mercado Pago checkouts in 1–12 installments with signed webhooks. Every paid charge issues a printable receipt.
- Monthly report: received, delivered, average ticket, receivable balance, best-selling parts, orders per mechanic and low stock.
- Plans with enforced limits (orders per month, bays, mechanics), charged the same way, partial amounts included.
- Interface in Portuguese, English and Spanish. Owned components only: no native dialogs, selects, calendars or file buttons.

## Stack

React 19 + Vite + TypeScript on the front, Hono + `node:sqlite` on the back, Vitest and Playwright for tests. One Node process serves the API and the built front-end.

## Run it

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

Configuration comes from environment variables (see `.env.example`): `PORT`, `APP_URL`, `KREVTA_DB`, `APP_SECRET`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) for password recovery and quote e-mail, and payment providers (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Without SMTP or a provider, the affected action fails with a clear error naming the missing variable — nothing is simulated.

## Verify

```bash
npm run check      # typecheck + lint + format check
npm test           # Vitest
npm run test:e2e   # Playwright, full shop flow
npm run screenshots
```

## Docs

- [Português](README.pt-BR.md) · [Español](README.es.md)
- [Decisions](docs/decisions.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

MIT — see [LICENSE](LICENSE).
