import { lazy } from 'react'
import { Route, Routes } from 'react-router'

import { LoginPage } from '../auth/LoginPage'
import { RegisterPage } from '../auth/RegisterPage'
import { AppLayout } from '../layout/AppLayout'
import { HomePage } from '../pages/HomePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RequireRole } from './RequireRole'

// Pages behind a login, and the bigger public ones, load on first visit (see AppLayout's
// Suspense), so the first page needs less JavaScript. The map library only loads with the
// pages that show a map.
const AdminBookingsPage = lazy(() =>
  import('../admin/AdminBookingsPage').then((m) => ({ default: m.AdminBookingsPage })),
)
const ProviderQueuePage = lazy(() =>
  import('../admin/ProviderQueuePage').then((m) => ({ default: m.ProviderQueuePage })),
)
const ProviderReviewPage = lazy(() =>
  import('../admin/ProviderReviewPage').then((m) => ({ default: m.ProviderReviewPage })),
)
const AccountPage = lazy(() =>
  import('../account/AccountPage').then((m) => ({ default: m.AccountPage })),
)
const BookingPage = lazy(() =>
  import('../booking/BookingPage').then((m) => ({ default: m.BookingPage })),
)
const BookingDetailPage = lazy(() =>
  import('../bookings/BookingDetailPage').then((m) => ({ default: m.BookingDetailPage })),
)
const MyBookingsPage = lazy(() =>
  import('../bookings/MyBookingsPage').then((m) => ({ default: m.MyBookingsPage })),
)
const ServiceDetailPage = lazy(() =>
  import('../catalog/ServiceDetailPage').then((m) => ({ default: m.ServiceDetailPage })),
)
const ServicesPage = lazy(() =>
  import('../catalog/ServicesPage').then((m) => ({ default: m.ServicesPage })),
)
const NotificationsPage = lazy(() =>
  import('../notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
)
const EarningsPage = lazy(() =>
  import('../provider/EarningsPage').then((m) => ({ default: m.EarningsPage })),
)
const JobsPage = lazy(() => import('../provider/JobsPage').then((m) => ({ default: m.JobsPage })))
const OnboardingPage = lazy(() =>
  import('../provider/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
)
const ProviderReviewsPage = lazy(() =>
  import('../provider/ProviderReviewsPage').then((m) => ({ default: m.ProviderReviewsPage })),
)

/**
 * Every screen in the app.
 * The API enforces the same access rules; these guards just keep the UI tidy.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        {/* Anyone */}
        <Route index element={<HomePage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="services/:slug" element={<ServiceDetailPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />

        {/* Any logged-in user */}
        <Route
          path="account"
          element={
            <RequireRole>
              <AccountPage />
            </RequireRole>
          }
        />
        <Route
          path="bookings/:id"
          element={
            <RequireRole>
              <BookingDetailPage />
            </RequireRole>
          }
        />
        <Route
          path="notifications"
          element={
            <RequireRole>
              <NotificationsPage />
            </RequireRole>
          }
        />

        {/* Customers */}
        <Route
          path="book/:slug"
          element={
            <RequireRole roles={['CUSTOMER']}>
              <BookingPage />
            </RequireRole>
          }
        />
        <Route
          path="bookings"
          element={
            <RequireRole roles={['CUSTOMER']}>
              <MyBookingsPage />
            </RequireRole>
          }
        />

        {/* Providers */}
        <Route
          path="provider/onboarding"
          element={
            <RequireRole roles={['PROVIDER']}>
              <OnboardingPage />
            </RequireRole>
          }
        />
        <Route
          path="provider/jobs"
          element={
            <RequireRole roles={['PROVIDER']}>
              <JobsPage />
            </RequireRole>
          }
        />
        <Route
          path="provider/earnings"
          element={
            <RequireRole roles={['PROVIDER']}>
              <EarningsPage />
            </RequireRole>
          }
        />
        <Route
          path="provider/reviews"
          element={
            <RequireRole roles={['PROVIDER']}>
              <ProviderReviewsPage />
            </RequireRole>
          }
        />

        {/* Admins */}
        <Route
          path="admin/providers"
          element={
            <RequireRole roles={['ADMIN']}>
              <ProviderQueuePage />
            </RequireRole>
          }
        />
        <Route
          path="admin/providers/:id"
          element={
            <RequireRole roles={['ADMIN']}>
              <ProviderReviewPage />
            </RequireRole>
          }
        />
        <Route
          path="admin/bookings"
          element={
            <RequireRole roles={['ADMIN']}>
              <AdminBookingsPage />
            </RequireRole>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
