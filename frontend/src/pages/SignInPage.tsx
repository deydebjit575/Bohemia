import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, Mail, Satellite, Sparkles, User } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

export const SignInPage: React.FC = () => {
  const navigate = useNavigate()
  const { setAuth, loginDemo } = useAuth()
  const [mode, setMode] = useState<'signin' | 'register'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [organization, setOrganization] = useState('Environmental Monitoring Division')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res =
        mode === 'signin'
          ? await api.login(email, password)
          : await api.register({ email, full_name: fullName, organization, password })
      setAuth(res.access_token, res.user)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.message || 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  const handleDemo = async () => {
    setLoading(true)
    setError(null)
    try {
      await loginDemo()
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.message || 'Demo login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[82vh] max-w-md items-center px-4 py-10">
      <div className="w-full rounded-2xl border border-[#A7B8B5]/20 bg-[#182A38] p-6 shadow-2xl space-y-5">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#20C9C3]/45 bg-[#123B3A]">
            <Satellite className="h-6 w-6 text-[#20C9C3]" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-[#F1F5F3]">
            {mode === 'signin' ? 'Sign In to TERRASCOPE AI' : 'Create Analyst Account'}
          </h1>
          <p className="mt-1 text-xs text-[#A7B8B5]">
            Save satellite change analyses, review alerts, and sign generated PDF intelligence briefs
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-[#A7B8B5]/20 bg-[#0B1724] p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`rounded-lg py-2 transition ${
              mode === 'signin' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-lg py-2 transition ${
              mode === 'register' ? 'bg-[#20C9C3] text-[#0B1724] font-semibold' : 'text-[#A7B8B5]'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-[#E76F65]/45 bg-[#E76F65]/15 px-3 py-2 text-xs text-[#F1F5F3]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-[#A7B8B5]">Full Name</label>
                <div className="flex items-center rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 focus-within:border-[#20C9C3]">
                  <User className="h-4 w-4 text-[#A7B8B5]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Ananya Sen"
                    className="w-full bg-transparent px-2.5 py-2.5 text-sm text-[#F1F5F3] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[#A7B8B5]">Organization</label>
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 py-2.5 text-sm text-[#F1F5F3] focus:border-[#20C9C3] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-[#A7B8B5]">Email Address</label>
            <div className="flex items-center rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 focus-within:border-[#20C9C3]">
              <Mail className="h-4 w-4 text-[#A7B8B5]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@terrascope.ai"
                className="w-full bg-transparent px-2.5 py-2.5 text-sm text-[#F1F5F3] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[#A7B8B5]">Password</label>
            <div className="flex items-center rounded-xl border border-[#A7B8B5]/25 bg-[#0B1724] px-3 focus-within:border-[#20C9C3]">
              <Lock className="h-4 w-4 text-[#A7B8B5]" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-transparent px-2.5 py-2.5 text-sm text-[#F1F5F3] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#20C9C3] py-2.5 text-sm font-semibold text-[#0B1724] transition hover:bg-[#34dcd6] disabled:opacity-60"
          >
            {loading ? 'Authenticating...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="border-t border-[#A7B8B5]/15 pt-4">
          <button
            type="button"
            onClick={handleDemo}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#20C9C3]/40 bg-[#123B3A] py-2.5 text-xs font-semibold text-[#20C9C3] transition hover:bg-[#164a49]"
          >
            <Sparkles className="h-4 w-4 text-[#20C9C3]" />
            One-Click Demo Analyst Login (Hackathon Mode)
          </button>
        </div>
      </div>
    </div>
  )
}
