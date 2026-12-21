# Vekaro

Auto repair shop in Vekaro: customers, vehicles with photo and plate, work orders with labor and parts, quotes the customer approves through a signed public link, parts stock with automatic deduction, bay and mechanic scheduling, charging in 1–12 installments (partial amounts allowed) and receipts.

![Vekaro shop floor landing](capturas/landing-1440.png)
![Order path: the ticket advances through four stations on scroll](capturas/landing-ticket-1440.png)
![Shop floor plan and plans](capturas/landing-planta-1440.png)
![Vekaro mobile landing](capturas/landing-390.png)
![Orders with the order inspector](capturas/ordens-1440.png)
![Orders on mobile](capturas/ordens-390.png)

## Features

- Register customers and vehicles (photo, plate in old or Mercosur format, mileage) and see each vehicle's full history.
- Open a work order, add labor and parts from stock, set discount, mechanic, bay and promised time. The order inspector opens in tabs (summary and order) and highlights the next action.
- Send the quote as a signed link (7 days); the customer approves or declines without an account, and the decision is recorded with name and time.
- Start the job and parts leave stock automatically; cancelling returns them. Stock never goes negative.
- Schedule bays and mechanics with conflict detection. An appointment can be linked to an open order of the same vehicle, rescheduled, and it closes with the order: cancelling the order cancels the appointment, delivering it marks it done.
- Charge the order balance in full or in part: cash/card/Pix/transfer registered at the shop, or Pix copy-and-paste, Stripe and Mercado Pago checkouts in 1–12 installments with signed webhooks. Every paid charge issues a printable receipt.
- Monthly report: received, delivered, average ticket, receivable balance, best-selling parts, orders per mechanic and low stock.
- Plans with enforced limits (orders per month, bays, mechanics), charged the same way, partial amounts included.
- Interface in Portuguese, English and Spanish. Owned components only: no native dialogs, selects, calendars or file buttons.

## Look

Gunmetal bar and landing hero over a steel-gray field, signal red `#C62F2F` rationed to the primary action and the active item. Archivo for headings (weight 500/600), IBM Plex Sans for the interface and IBM Plex Mono for plates, order numbers and statuses. The mark is the lucide `Gauge` icon on a 4px graphite plate. The landing animates a single idea: an order ticket that moves through check-in, bay, approval and handover as the page scrolls, with a decoding plate, pointer spotlight on the bays and a lightly magnetic call to action. All motion stops under `prefers-reduced-motion`.

## Stack

React 19 + Vite + TypeScript on the front, Hono + `node:sqlite` on the back, Vitest and Playwright for tests. One Node process serves the API and the built front-end.

## Run it

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

Configuration comes from environment variables (see `.env.example`): `PORT`, `APP_URL`, `VEKARO_DB`, `APP_SECRET`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) for password recovery and quote e-mail, and payment providers (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Without SMTP or a provider, the affected action fails with a clear error naming the missing variable — nothing is simulated.

## Deploy

One Node process (`npm run build && npm start`) behind a reverse proxy with
HTTPS. Set `APP_URL` to the public origin, `APP_SECRET` to a long random
value, `VEKARO_DB` to a persistent volume path, and the SMTP/payment
variables for the providers in use. Register the Stripe and Mercado Pago
webhook endpoints against the public origin. Back up the SQLite file on the
volume.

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

## Ecosystem

Complete on its own. Declared integration, where a real flow exists: a lead
captured in the conversation hub (Ostiva) becomes a customer/vehicle and a
quote here (`lead.criado`, `proposta.aceita`); order and charge events leave
as signed webhooks through the webhook bus (Nuncia), for example
`cobranca.paga`. Today the product is connectable through its HTTP API and
signed payment webhooks; the sibling connector is not implemented yet and no
screen depends on it.
