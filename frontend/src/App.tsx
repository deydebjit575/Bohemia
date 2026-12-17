import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { Navbar } from './components/Navbar'
import { AuthProvider } from './context/AuthContext'
import { AlertsPage } from './pages/AlertsPage'
import { DashboardPage } from './pages/DashboardPage'
import { LandingPage } from './pages/LandingPage'
import { PredictiveRiskPage } from './pages/PredictiveRiskPage'
import { ReportsPage } from './pages/ReportsPage'
import { SatelliteAnalysisPage } from './pages/SatelliteAnalysisPage'
import { SignInPage } from './pages/SignInPage'

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <div className="min-h-screen flex flex-col">
                <Navbar />
                <main className="flex-1">
                  <LandingPage />
                </main>
              </div>
            }
          />
          <Route
            path="/signin"
            element={
              <div className="min-h-screen flex flex-col">
                <Navbar />
                <main className="flex-1">
                  <SignInPage />
                </main>
              </div>
            }
          />
          <Route
            path="/dashboard"
            element={
              <AppShell>
                <DashboardPage />
              </AppShell>
            }
          />
          <Route
            path="/analysis"
            element={
              <AppShell>
                <SatelliteAnalysisPage />
              </AppShell>
            }
          />
          <Route
            path="/risk"
            element={
              <AppShell>
                <PredictiveRiskPage />
              </AppShell>
            }
          />
          <Route
            path="/alerts"
            element={
              <AppShell>
                <AlertsPage />
              </AppShell>
            }
          />
          <Route
            path="/reports"
            element={
              <AppShell>
                <ReportsPage />
              </AppShell>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
