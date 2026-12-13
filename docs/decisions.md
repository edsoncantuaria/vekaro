# Decisions

- **One Node process, SQLite file.** A single shop's data fits `node:sqlite`; no external database to operate. Photos are resized in the browser and stored as data URLs (validated server-side) so the whole product is one deployable unit.
- **Stock deduction on start, not on quote.** A quote reserves nothing; parts leave stock when the order enters `in_progress`, and return on cancel or item removal. Insufficient stock blocks the transition instead of going negative.
- **Signed quote link.** The public approval URL carries an HMAC-signed payload (order, expiry, nonce) and only its hash is stored, so links are revocable by regenerating and expire in 7 days.
- **Charges are one table.** Plan subscriptions and order payments share `charges` (purpose + ref), so partial amounts, 1–12 installments, Pix/Stripe/Mercado Pago checkout and signed webhooks work identically for both. Manual payments at the shop are paid charges with a method, and every paid charge renders a receipt.
- **No simulated providers.** Without SMTP or payment credentials the action fails with an error naming the missing environment variable.
- **Visual identity.** Strict enterprise ruler: `#F7F8FA` background, white sidebar with thin border, Inter 13px, radius 6, violet `#6D28D9` only as a thin accent (active filet, links, focus, status dots), dense order table with a right-hand inspector.
