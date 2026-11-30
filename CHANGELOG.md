# Changelog

All notable changes to the HomeHelp web frontend. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-11-24

First release: a screen for every main flow of the [HomeHelp API](https://github.com/iamuttam07/homehelp) v0.1.0. See the [README](README.md) for details.

### Added

- **Foundations:** React 19, TypeScript, and Vite; Mantine UI; React Router; TanStack Query; oxlint, Prettier, Vitest, Testing Library, and MSW; GitHub Actions CI.
- **API layer:** types generated from the backend's OpenAPI spec; problem-details errors as `ApiError`; access tokens refreshed once per tab (and locked across tabs) with retry; retries only for network errors and 5xx.
- **Accounts:** sign-up, login with return to the page you wanted, session restore on reload, logout; role-based navigation and page guards.
- **Catalog:** categories, search, price and length filters, sorting, and pages, all kept in the address; service details.
- **Account:** profile editing and an address book of up to 10 addresses, with a map (Leaflet and OpenStreetMap) to pin each one.
- **Booking:** address, day, and time choice; a 10-minute hold with a live countdown; confirmation with simulated payment.
- **My bookings:** list with status filter; booking details with history and payment; cancellation with the refund shown first; rescheduling to the booking's free times; reviews of completed bookings.
- **Providers:** onboarding checklist (profile, services, service area on a map with a radius, weekly hours) and submission; jobs with start, complete, and cancel; earnings; reviews.
- **Admins:** provider approval queue and profile review with approve or reject; all bookings with status filter; cancellation of any open booking.
- **Notifications:** header bell with the unread count, polled every 30 seconds, refreshing booking pages when something new arrives; notifications page with mark as read.
- **Polish:** pages loaded on demand (about 150 kB gzipped first download), an error screen for crashing pages, tab titles, and layouts that fit a 375 px phone.
- **End-to-end tests:** Playwright journeys for a visitor, a customer booking (with the provider's notification), a provider, and an admin, against the real API's demo data.

[0.1.0]: https://github.com/iamuttam07/homehelp-web/releases/tag/v0.1.0
