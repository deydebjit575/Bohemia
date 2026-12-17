import React, { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bell,
  FileText,
  Globe2,
  Layers,
  LogOut,
  Menu,
  Satellite,
  UserCheck,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const isLanding = location.pathname === '/'

  const navItems: Array<{
    label: string
    to: string
    isHash: boolean
    icon?: React.ComponentType<{ className?: string }>
  }> = isLanding
    ? [
        { label: 'Home', to: '/#hero', isHash: true },
        { label: 'Platform', to: '/#platform', isHash: true },
        { label: 'Features', to: '/#features', isHash: true },
        { label: 'Data Sources', to: '/#datasources', isHash: true },
        { label: 'About', to: '/#about', isHash: true },
        { label: 'Dashboard', to: '/dashboard', isHash: false },
      ]
    : [
        { label: 'Home', to: '/', isHash: false, icon: Globe2 },
        { label: 'Dashboard', to: '/dashboard', isHash: false, icon: Layers },
        { label: 'Satellite Analysis', to: '/analysis', isHash: false, icon: Satellite },
        { label: 'Predictive Risk & XAI', to: '/risk', isHash: false, icon: Activity },
        { label: 'Alerts', to: '/alerts', isHash: false, icon: Bell },
        { label: 'Reports', to: '/reports', isHash: false, icon: FileText },
      ]

  const handleHashClick = (to: string) => {
    setMobileOpen(false)
    const id = to.split('#')[1]
    if (location.pathname !== '/') {
      navigate('/')
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 100)
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#A7B8B5]/15 bg-[#0B1724]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#20C9C3]/45 bg-[#123B3A] shadow-sm">
            <Satellite className="h-5 w-5 text-[#20C9C3] transition-transform group-hover:scale-105" />
          </div>
          <div>
            <span className="font-display text-base font-bold tracking-wider text-[#F1F5F3]">
              TERRASCOPE <span className="text-[#20C9C3]">AI</span>
            </span>
            <p className="hidden text-[10px] tracking-widest text-[#A7B8B5] uppercase sm:block">
              Earth Observation Intelligence
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) =>
            item.isHash ? (
              <button
                key={item.label}
                onClick={() => handleHashClick(item.to)}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#A7B8B5] transition hover:bg-[#182A38] hover:text-[#20C9C3]"
              >
                {item.label}
              </button>
            ) : (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#123B3A] text-[#20C9C3] border border-[#20C9C3]/50'
                      : 'text-[#A7B8B5] hover:bg-[#182A38] hover:text-[#F1F5F3]'
                  }`
                }
              >
                {item.icon && <item.icon className="h-3.5 w-3.5" />}
                {item.label}
              </NavLink>
            )
          )}
        </nav>

        {/* Auth / Action */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-[#A7B8B5]/20 bg-[#182A38] px-3 py-1.5 text-xs">
                <UserCheck className="h-3.5 w-3.5 text-[#75B989]" />
                <span className="font-medium text-[#F1F5F3]">{user.full_name}</span>
              </div>
              <button
                onClick={logout}
                title="Sign Out"
                className="rounded-lg border border-[#A7B8B5]/20 p-2 text-[#A7B8B5] transition hover:border-[#E76F65]/60 hover:text-[#E76F65]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/signin"
                className="rounded-lg border border-[#A7B8B5]/25 bg-[#182A38]/70 px-3.5 py-1.5 text-sm font-medium text-[#F1F5F3] transition hover:border-[#20C9C3] hover:text-[#20C9C3]"
              >
                Sign In
              </Link>
              {isLanding && (
                <Link
                  to="/dashboard"
                  className="rounded-lg bg-[#20C9C3] px-3.5 py-1.5 text-sm font-semibold text-[#0B1724] transition hover:bg-[#34dcd6]"
                >
                  Open Dashboard
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          className="rounded-lg border border-[#A7B8B5]/25 p-2 text-[#F1F5F3] lg:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#A7B8B5]/15 bg-[#0B1724] px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) =>
              item.isHash ? (
                <button
                  key={item.label}
                  onClick={() => handleHashClick(item.to)}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium text-[#F1F5F3] hover:bg-[#182A38]"
                >
                  {item.label}
                </button>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#F1F5F3] hover:bg-[#182A38]"
                >
                  {item.label}
                </NavLink>
              )
            )}
            <Link
              to="/signin"
              onClick={() => setMobileOpen(false)}
              className="mt-1 rounded-lg border border-[#20C9C3]/40 bg-[#123B3A] px-3 py-2 text-center text-sm font-medium text-[#20C9C3]"
            >
              {user ? `Signed in: ${user.full_name}` : 'Sign In'}
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
