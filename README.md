# HomeHelp Web

[![CI](https://github.com/iamuttam07/homehelp-web/actions/workflows/ci.yml/badge.svg)](https://github.com/iamuttam07/homehelp-web/actions/workflows/ci.yml)

The web frontend for **HomeHelp**, an open-source, learning-focused home services marketplace. Customers book services such as cleaning, plumbing, or salon-at-home; providers onboard and complete the jobs; admins approve providers.

> **Status:** v0.1.0, every main flow of the API has a screen. An educational project, not production-ready.
> HomeHelp is an independent educational project. It is not affiliated with any commercial service marketplace.
> The API lives in a separate repository, [homehelp](https://github.com/iamuttam07/homehelp); its [frontend API guide](https://github.com/iamuttam07/homehelp/blob/main/docs/frontend-api-guide.md) describes how this app uses it.

## Tech stack

- React 19 + TypeScript, built with Vite
- [Mantine](https://mantine.dev) UI components and [Tabler icons](https://tabler.io/icons)
- [React Router](https://reactrouter.com) for pages
- [TanStack Query](https://tanstack.com/query) for loading and caching API data
- A typed API client: [openapi-typescript](https://openapi-ts.dev) types + [openapi-fetch](https://openapi-ts.dev/openapi-fetch/)
- Vitest + Testing Library + [MSW](https://mswjs.io) (a fake API) for tests, [Playwright](https://playwright.dev) for end-to-end tests, oxlint for linting, Prettier for formatting

- [Leaflet](https://leafletjs.com) + [react-leaflet](https://react-leaflet.js.org) maps with OpenStreetMap tiles

## Getting started

### Prerequisites

- Node.js 22.12 or newer (`node -v`)
- The [HomeHelp API](https://github.com/iamuttam07/homehelp) running on http://localhost:8080. For frontend work, start it with demo data:

  ```bash
  HOMEHELP_DEMO_DATA=true ./mvnw spring-boot:run
  ```

### Run the app

```bash
npm install
cp .env.example .env.local   # optional: only if the API isn't on localhost:8080
npm run dev                  # http://localhost:5173
```

The dev server always uses port **5173**, the origin the API allows by default (CORS).

### Scripts

| Command             | What it does                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| `npm run dev`       | Start the dev server with hot reload                                    |
| `npm run build`     | Type-check and build for production into `dist/`                        |
| `npm run preview`   | Serve the production build locally                                      |
| `npm run lint`      | Lint with oxlint (warnings fail)                                        |
| `npm run typecheck` | Type-check with TypeScript                                              |
| `npm test`          | Run the tests once (`npm run test:watch` to keep watching)              |
| `npm run format`    | Format all files with Prettier (`format:check` only checks)             |
| `npm run check`     | Lint, type-check, format check, and tests: what CI runs before building |
| `npm run e2e`       | End-to-end tests in a real browser against the running API (see below)  |

### Configuration

| Variable       | Default                 | Notes                                                        |
| -------------- | ----------------------- | ------------------------------------------------------------ |
| `VITE_API_URL` | `http://localhost:8080` | Base URL of the API. Put it in `.env.local` (not committed). |

## End-to-end tests

Four journeys run in Chromium against the real API and its demo data (`e2e/`):

- a visitor browses and searches the catalog, and is asked to log in to book;
- a new customer signs up, adds an address (from the browser's location), holds a time, and books a leak repair; the demo plumber gets the notification and opens the job; the customer cancels for a full refund;
- the demo plumber checks jobs, earnings, reviews, and onboarding;
- an admin looks at an approved provider's profile and a completed booking.

```bash
# in the homehelp (API) repo
docker compose up -d
HOMEHELP_DEMO_DATA=true ./mvnw spring-boot:run

# here (first time: npx playwright install chromium)
npm run e2e
```

The dev server is started if it isn't running. Each run signs up a fresh customer and cancels its booking at the end (also when a step fails), so the tests can be repeated on the same database. If your database has extra providers near Shoreditch, the booking may go to one of them; the plumber step is then skipped with a note in the report. For a run on a clean database, start a second API and dev server and point the tests at them with `E2E_BASE_URL` and `VITE_API_URL`. Failures keep a trace and screenshot (`npx playwright show-report`).

The end-to-end tests need the API, so CI runs only `npm run check` and the build.

## Talking to the API

All calls go through the typed client in `src/api`:

```ts
import { api, call } from './api/client'

const me = await call(api.GET('/api/users/me'))
const services = await call(
  api.GET('/api/catalog/services', { params: { query: { category: 'plumbing' } } }),
)
```

- **Types** come from the backend's OpenAPI spec, saved in `openapi/homehelp-api.json` and turned into `src/api/schema.d.ts`. A wrong path, parameter, or field fails the type-check. When the backend changes: start it, then `npm run api:spec && npm run api:types`. (The generator runs with TypeScript 5 through `npx`, because it needs TypeScript's JavaScript API, which TypeScript 7 doesn't have.)
- **Login tokens** are kept in localStorage (shared by all tabs) and added to every request. When the access token expires, the client refreshes it **once** (requests failing at the same time share that refresh, and tabs take turns through a browser lock so a refresh token is never used twice) and retries the request. If refreshing fails, the tokens are cleared and the app shows you logged out.
- **Errors** are thrown as `ApiError`: `code` is the short problem type (e.g. `slot-unavailable`) to switch on, `message` is readable, `fieldErrors` maps validation errors onto form fields, and `isNetworkError` means the server couldn't be reached.
- **TanStack Query** caches data; it retries network and server errors (twice at most) but never answers like 404 or 409.

## Logging in

- **Log in** (`/login`) and **sign up** (`/register`, as a customer or a provider) check the same rules as the API before submitting and show the API's field errors next to the fields. Sign-up logs you in straight away: providers go to onboarding, customers to the page they were heading for.
- After logging in you return to the page you tried to open (`?next=`, only paths inside the app), or to your role's home: customers `/`, providers `/provider/jobs`, admins `/admin/providers`.
- On a page load, saved tokens are used to load your user (`GET /api/users/me`); protected pages show a spinner meanwhile instead of bouncing to the login page.
- **Log out** revokes the refresh token on the server, forgets the tokens, and empties cached data. A session that expires on its own sends you to the login page with `?next=`; logging out yourself goes home.
- In development, the login page shows the demo account to use with the API's demo data.

## Catalog

- **Home** shows the categories (icon and service count), each linking to its services.
- **`/services`** lists services with category chips, search (runs once typing pauses), a price range, a maximum length, sorting, and pages. The filters live in the address, e.g. `/services?category=plumbing&sort=price_asc`, so results can be shared, bookmarked, and navigated with Back.
- **`/services/:slug`** shows the price, length, and description with a **Book** button: customers go to booking; visitors log in first and then continue to booking; providers and admins are told only customers can book.
- Loading shows placeholders, a failed load offers **Try again**, and an unknown service shows "Page not found".

## Account and addresses

`/account` (any logged-in user):

- **Profile:** edit name and phone (email and account type are shown, not editable). Saving updates the header straight away.
- **Addresses:** a list with the default first; add, edit, **Make default**, and delete (with a confirmation; deleting the default promotes the oldest other address). Adding stops at 10, the API's limit.
- **Location on a map:** each address needs a pin, because providers are matched by distance. The map is [Leaflet](https://leafletjs.com) with free [OpenStreetMap](https://www.openstreetmap.org) tiles (no API key): click to drop the pin, drag to adjust, or **Use my location**.

Tests replace the map with a simple stand-in (Leaflet needs a real browser layout); the map itself is checked in the browser.

## Booking

`/book/:slug` (customers) walks through four steps on one page:

1. **Where:** choose one of your addresses (the default is preselected), or add one without leaving the page.
2. **When:** the next 14 days.
3. **Time:** free start times from `GET /api/slots`, shown in your browser's time zone (which is also sent to the API).
4. **Confirm:** choosing a time **holds** it for you (`POST /api/slot-holds`) with a live 10-minute countdown; add optional notes and **Confirm booking**. Choosing another time moves the hold; changing the address or date, or leaving the page, lets it go.

The confirmation shows the date and time, address, provider, and the (simulated) payment, with links to the booking and to My bookings.

If someone else takes the time first, the times refresh with a message; if the countdown runs out, confirming is disabled until you pick again; if the hold has gone by the time you confirm, you're sent back to the times.

## My bookings

- **`/bookings`** lists your bookings soonest first, with a status filter (kept in the address, e.g. `?status=CANCELLED`) and pages.
- **`/bookings/:id`** shows when and where, the provider (or, for providers and admins, the customer and phone), notes, the payment (paid, refunded, reference), any cancellation, and the full history.
- **Cancel** shows exactly what you'll get back before you confirm: a full refund, or within 24 hours of the start a 25% late fee.
- **Reschedule** offers the times your booking could move to (`GET /api/bookings/{id}/slots`: same service, duration, and place, with its current time counted as free). It's available until 24 hours before the start, at most twice; when it's closed, the page says why.
- **Review** appears once a booking is completed: stars (1-5) and an optional comment, once per booking.

The booking rules shown in the UI (24 hours, 25%, twice) mirror the API's; the API always has the final say.

## Provider onboarding

`/provider/onboarding` (providers) is one page:

- **Status and checklist:** services, area, and hours, each ticked once saved; **Submit for review** when all three are done. A rejected profile shows the admin's reason and can be resubmitted; pending and approved profiles say so.
- **About you:** a short bio and years of experience.
- **Services you offer:** checkboxes grouped by category.
- **Where you work:** a pin for your base and a 1-50 km travel radius, drawn as a circle on the map.
- **Weekly hours:** per day, up to four time ranges on quarter hours, in your chosen time zone. Overlapping or back-to-front ranges are flagged before saving, and the API's own problem list is shown if it disagrees.

Each section saves on its own; providers can keep editing after approval.

## Provider jobs, earnings, and reviews

- **`/provider/jobs`** lists the provider's jobs soonest first, filtered by status (kept in the address). Each opens the shared booking page, which for the assigned provider adds:
  - **Start job**, enabled from 30 minutes before the start (the page says when);
  - **Mark as completed** once in progress;
  - **Cancel job**, which needs a reason; the customer gets a full refund.
- **`/provider/earnings`**: net earnings, earned (completed jobs plus late-cancellation fees), the 20% commission, and upcoming paid jobs. Payments are simulated.
- **`/provider/reviews`**: average rating, count, and each review (`GET /api/providers/{id}/reviews` with the provider's own id).

## Admin

- **`/admin/providers`**: providers by onboarding status, the review queue (oldest submission first) by default, other statuses with the filter.
- **`/admin/providers/:id`**: the whole profile (contact, bio, experience, services, service area, weekly hours). While it waits for review: **Approve**, or **Reject** with a reason the provider sees. Missing parts are flagged.
- **`/admin/bookings`**: every booking, soonest first, with customer and provider, filtered by status (`GET /api/admin/bookings`). Each opens the booking page, where admins can **Cancel booking** (confirmed or in progress) with a reason; the customer gets a full refund.

## Notifications

- The header bell shows the unread count (9+ above nine). It asks the API every 30 seconds (`GET /api/notifications/unread-count`), pauses while the tab is hidden, and checks again when you come back.
- When the count goes up, open booking, job, onboarding, and admin pages refresh too, so what the notification describes is already on screen.
- **`/notifications`** lists them newest first (all, or unread only, kept in the address as `?show=unread`). Each links to what it's about: its booking, the onboarding page (approved or rejected), or your reviews. Opening one marks it read; there's also **Mark as read** and **Mark all as read**.

## Loading, errors, and small screens

- **Code splitting:** the home, login, sign-up, and not-found pages are in the first download; every other page loads the first time it's opened (`React.lazy` with a spinner), and the map library only with the pages that show a map. The first download is about 150 kB gzipped.
- **Crashes:** if a page throws while rendering, it shows "Something went wrong" with **Reload the page** and **Go home**, while the header and menu keep working. Moving to another page clears it. After a new version is deployed, a page whose file no longer exists asks for a reload.
- **Tab titles:** every page names the browser tab, e.g. "Leak repair · HomeHelp".
- **Phones:** every page fits a 375 px screen: the menu moves into the burger, status filters scroll sideways, and weekly hours wrap under the day.

## Pages and access

| Who                | Pages                                                                               |
| ------------------ | ----------------------------------------------------------------------------------- |
| Anyone             | `/` home, `/services`, `/services/:slug`, `/login`, `/register`                     |
| Any logged-in user | `/account`, `/bookings/:id`, `/notifications`                                       |
| Customers          | `/book/:slug`, `/bookings`                                                          |
| Providers          | `/provider/onboarding`, `/provider/jobs`, `/provider/earnings`, `/provider/reviews` |
| Admins             | `/admin/providers`, `/admin/providers/:id`, `/admin/bookings`                       |

Visitors opening a page that needs a login are sent to `/login?next=<page>`; logged-in users opening another role's page see "No access". The header shows each role's own links. The API enforces the same rules; the frontend only keeps the UI tidy.

## Project layout

```
e2e/              Playwright end-to-end journeys (npm run e2e; playwright.config.ts)
openapi/          the backend's OpenAPI spec (input for the generated types)
scripts/          fetch-openapi.mjs (npm run api:spec)
src/
  main.tsx        entry point: providers (Mantine, Query, router, session) and the app
  api/            typed client, token storage and refresh, ApiError, query client, schema.d.ts
  App.tsx         the app
  routing/        all routes (AppRoutes) and the RequireRole guard
  layout/         header, navigation by role, mobile menu, page titles, error boundary
  pages/          pages (home, not found, no access)
  provider/       provider onboarding (status, profile, services, area, weekly hours), jobs, job actions, earnings, reviews
  auth/           login and sign-up pages, auth API calls, form rules, redirects
  booking/        booking flow: address, date, times, hold countdown, confirmation
  bookings/       my bookings, booking detail, cancel, reschedule, review
  admin/          provider approvals queue and review, all bookings, admin cancel
  common/         small shared pieces (ReasonModal)
  notifications/  header bell with polling, notifications page
  account/        profile form and address book
  catalog/        categories, service list with filters, service detail
  format/         money, duration, and date/time formatting (in the user's time zone)
  map/            LocationPicker (Leaflet map to pin a location)
  session/        who is logged in: restored on start-up, cleared on logout or expiry
  theme.ts        Mantine theme (colours, fonts, radius)
  config.ts       settings from environment variables
  test/           test setup, fake API (MSW) with catalog, account, booking, bookings, provider, admin, and notifications fixtures, map stand-in, helpers
.github/workflows/ci.yml   CI: install, check, build
```

## License

[MIT](LICENSE)
