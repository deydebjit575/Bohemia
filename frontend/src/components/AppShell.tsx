import React, { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe2,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Satellite,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const WORKSPACE_LINKS = [
  { label: 'Intelligence Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Satellite Image Analysis', to: '/analysis', icon: Satellite },
  { label: 'Predictive Risk & XAI', to: '/risk', icon: Activity },
  { label: 'Environmental Alerts', to: '/alerts', icon: Bell },
  { label: 'PDF Intelligence Reports', to: '/reports', icon: FileText },
]

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B1724] text-[#F1F5F3]">
      <div className="space-y-6 p-4">
        {/* Brand */}
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20C9C3]/40 bg-[#123B3A]">
              <Satellite className="h-5 w-5 text-[#20C9C3]" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <p className="font-display text-sm font-bold tracking-wider text-[#F1F5F3]">
                  TERRASCOPE <span className="text-[#20C9C3]">AI</span>
                </p>
                <p className="text-[10px] uppercase tracking-widest text-[#A7B8B5]">
                  Midnight Earth OS
                </p>
              </div>
            )}
          </Link>

          <button
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg border border-[#A7B8B5]/15 p-1.5 text-[#A7B8B5] transition hover:border-[#20C9C3]/40 hover:text-[#20C9C3] lg:block"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5">
          {!collapsed && (
            <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-widest text-[#A7B8B5]">
              Operations
            </p>
          )}
          {WORKSPACE_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#123B3A] text-[#20C9C3] border border-[#20C9C3]/40 shadow-sm'
                    : 'text-[#A7B8B5] hover:bg-[#182A38] hover:text-[#F1F5F3] border border-transparent'
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}

          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#A7B8B5] transition hover:bg-[#182A38] hover:text-[#F1F5F3]"
          >
            <Globe2 className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">Overview Landing</span>}
          </Link>
        </nav>
      </div>

      {/* Bottom Pipeline Status + Auth */}
      <div className="space-y-3 border-t border-[#A7B8B5]/15 p-4">
        {!collapsed && (
          <div className="rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] p-3 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-[#75B989]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Automated Raster Engine
            </div>
            <p className="mt-1 text-[#A7B8B5]">
              Sentinel-2 L2A STAC · Open-Meteo DEM · Scikit-learn RF
            </p>
          </div>
        )}

        {user ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#A7B8B5]/15 bg-[#182A38] px-3 py-2">
            <div className="flex items-center gap-2 overflow-hidden">
              <UserCheck className="h-4 w-4 shrink-0 text-[#75B989]" />
              {!collapsed && (
                <div className="truncate text-xs">
                  <p className="truncate font-semibold text-[#F1F5F3]">{user.full_name}</p>
                  <p className="truncate text-[10px] text-[#A7B8B5]">{user.role}</p>
                </div>
              )}
            </div>
            {!collapsed && (
              <button
                onClick={logout}
                title="Sign Out"
                className="rounded-lg p-1.5 text-[#A7B8B5] transition hover:text-[#E76F65]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <Link
            to="/signin"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#20C9C3] px-3 py-2 text-xs font-semibold text-[#0B1724] transition hover:bg-[#34dcd6]"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Analyst Sign In</span>}
          </Link>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#101C2C] text-[#F1F5F3]">
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#A7B8B5]/15 transition-all duration-200 lg:block ${
          collapsed ? 'w-[74px]' : 'w-[256px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Top Header + Drawer */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#A7B8B5]/15 bg-[#0B1724]/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link to="/" className="flex items-center gap-2">
            <Satellite className="h-5 w-5 text-[#20C9C3]" />
            <span className="font-display text-sm font-bold tracking-wider">
              TERRASCOPE <span className="text-[#20C9C3]">AI</span>
            </span>
          </Link>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg border border-[#A7B8B5]/20 p-1.5 text-[#F1F5F3]"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-64 border-r border-[#A7B8B5]/20 bg-[#0B1724] shadow-2xl">
              {SidebarContent}
            </div>
            <div
              className="flex-1 bg-black/60"
              onClick={() => setMobileOpen(false)}
            />
          </div>
        )}

        <main className="flex-1 overflow-x-hidden">{children}</main>
      </div>
    </div>
  )
}
