import React, { Suspense } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardLayout } from './dashboard-layout'
import { PageTransition, PageTransitionSkeleton } from '@/components/ui/page-transition'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { useAuthStore } from '@/stores/auth-store'

vi.mock('@/hooks/useSocket', () => ({
  useSocket: () => null,
}))

vi.mock('@/components/providers/offline-sync-provider', () => ({
  useOfflineSync: () => ({ isOnline: true, queueLength: 0 }),
}))

describe('DashboardLayout navigation transitions', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: {
        id: 'u1',
        email: 'admin@example.com',
        fullName: 'Admin User',
        role: 'ADMIN',
        isAdmin: true,
        phone: null,
        avatarUrl: null,
        isActive: true,
        approvalStatus: 'APPROVED',
        createdAt: new Date().toISOString(),
      },
      accessToken: 'test-token',
      isHydrated: true,
    })
  })

  it('never leaves main content blank during rapid or back-and-forth menu navigation', async () => {
    const user = userEvent.setup()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const LazyReports = React.lazy(
      () =>
        new Promise<{ default: React.ComponentType }>((resolve) =>
          setTimeout(
            () => resolve({ default: () => <div>Halaman Laporan Masalah</div> }),
            20,
          ),
        ),
    )

    const LazyRooms = React.lazy(
      () =>
        new Promise<{ default: React.ComponentType }>((resolve) =>
          setTimeout(
            () => resolve({ default: () => <div>Halaman Fasilitas Ruangan</div> }),
            20,
          ),
        ),
    )

    const wrap = (node: React.ReactNode) => (
      <ErrorBoundary>
        <Suspense fallback={<PageTransitionSkeleton />}>
          <PageTransition>{node}</PageTransition>
        </Suspense>
      </ErrorBoundary>
    )

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={wrap(<div>Halaman Dasbor Utama</div>)} />
              <Route path="/dashboard/reports" element={wrap(<LazyReports />)} />
              <Route path="/dashboard/rooms" element={wrap(<LazyRooms />)} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Halaman Dasbor Utama')).toBeInTheDocument()

    // Rapid back-and-forth navigation across sidebar links
    await user.click(screen.getByRole('link', { name: 'Laporan Masalah' }))
    await user.click(screen.getByRole('link', { name: 'Fasilitas & Ruangan' }))
    await user.click(screen.getByRole('link', { name: 'Dasbor' }))

    await waitFor(() => {
      expect(screen.getByText('Halaman Dasbor Utama')).toBeInTheDocument()
    })

    // Navigate again to lazy route and back
    await user.click(screen.getByRole('link', { name: 'Laporan Masalah' }))
    expect(await screen.findByText('Halaman Laporan Masalah')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Dasbor' }))
    expect(await screen.findByText('Halaman Dasbor Utama')).toBeInTheDocument()
  })
})
