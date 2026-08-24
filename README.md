# ERRANDISTA

**The people's delivery network.** Write a shopping list from any city on Earth; a local *errandista* claims it, shops it, and delivers it by hand. Uber-style two-sided marketplace, zero warehouses.

Live at **[errandista.com](https://errandista.com)**.

## What's in the MVP

- **Cinematic landing** — full-bleed stock-video hero, editorial Fraunces type, film grain, city ticker.
- **/request** — build a shopping list (paper-list UI), set delivery address + item budget, get a live receipt with fees, post it. Returns a tracking code like `ERA-7F3K`.
- **/board** — errandistas browse open errands (filter by city), claim one with name + contact. Claiming unlocks the delivery address and yields a private claim token (localStorage).
- **/e/:code** — live-ish tracking timeline (`open → claimed → shopping → delivering → delivered`). The claiming errandista sees private details and advances the status.
- **Fees (display only)** — items budget + 12% service fee (min $2) + $4.99 delivery. Payment happens on delivery between the two humans; no cards in the MVP.

## Stack

Node 18+ / Express, vanilla HTML/CSS/JS, JSON-file persistence (`data/db.json`, atomic writes, dependency-free). Self-hosted fonts (Fraunces, Instrument Sans, Spline Sans Mono) and compressed stock video ([Mixkit free license](https://mixkit.co/license/)).

```bash
npm install
npm start          # http://localhost:4600  (PORT env to override)
```

## API

| Method | Path | What |
| --- | --- | --- |
| POST | `/api/errands` | Post a list `{items[], city, country, address, requesterName, contact, budget}` |
| GET | `/api/errands?status=open&city=` | Browse the board (sanitized: no addresses/contacts) |
| GET | `/api/errands/:code?token=` | One errand; valid claim token unlocks private fields |
| POST | `/api/errands/:code/claim` | `{name, contact}` → claim token |
| POST | `/api/errands/:code/advance` | `{token}` → next status |
| GET | `/api/stats` | Counts |

## Deploy

`deploy/` has the systemd unit and nginx vhost used on the droplet (port 4600, HTTPS via certbot).

## MVP shortcuts, deliberately

No auth/accounts (claim tokens only), no payments, no geo-matching (city text filter), single-process JSON store. All of these are the next milestones, in that order.
