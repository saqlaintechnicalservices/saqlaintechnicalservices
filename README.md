# Qeemat.pk

Qeemat.pk is a **Pakistan-focused, government-trusted price verification platform** that helps citizens verify official rates and report overpricing.

## Core Features

- Urdu-first mobile-first public interface with English toggle.
- Fast item search across daily essentials (vegetables, fruits, grocery, fuel, utilities, medicines, transport, services, etc.).
- City-based official rates (Karachi, Lahore, Islamabad, and more).
- Source labeling for each rate (DC Office / Government Rate List).
- Daily price history comparison (today vs yesterday).
- Overpricing complaint submission with optional photo URL and geolocation.
- Admin dashboard with token-based authentication and report verification.
- Analytics for most searched items and most reported areas.

## Tech Stack

- Node.js built-in HTTP server (no external runtime dependencies)
- JSON-backed persistent datastore (`qeemat.json`)
- Vanilla HTML/CSS/JS (lightweight + mobile-first)

## Quick Start

```bash
npm start
```

Open: `http://localhost:3000`

### Default Admin Credentials

- Username: `admin`
- Password: `admin123`

> Change these credentials immediately for production.

## APIs (selected)

- `GET /api/cities`
- `GET /api/categories`
- `GET /api/items?q=<search>&cityId=<id>&lang=ur|en`
- `POST /api/reports`
- `POST /api/admin/login`
- `GET /api/admin/reports`
- `PATCH /api/admin/reports/:id/status`
- `POST /api/admin/prices`
- `GET /api/admin/analytics`

## Production Notes

- Integrate official government feeds (DC office endpoints) for automated daily updates via cron.
- Move from JSON storage to PostgreSQL for multi-instance scale.
- Add audit logs and role-based access control for multi-admin governance.
- Replace photo URL field with secure object storage uploads.
- Add SMS/WhatsApp complaint tracking IDs for citizens.
