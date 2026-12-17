import React, { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { User } from '../types/api'

interface AuthContextValue {
  user: User | null
  loading: boolean
  setAuth: (token: string, user: User) => void
  logout: () => void
  loginDemo: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: false,
  setAuth: () => {},
  logout: () => {},
  loginDemo: async () => {},
})

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    const token = localStorage.getItem('terrascope_token')
    if (!token) {
      setLoading(false)
      return
    }
    api
      .getMe()
      .then((u) => setUser(u))
      .catch(() => {
        localStorage.removeItem('terrascope_token')
      })
      .finally(() => setLoading(false))
  }, [])

  const setAuth = (token: string, u: User) => {
    localStorage.setItem('terrascope_token', token)
    setUser(u)
  }

  const logout = () => {
    localStorage.removeItem('terrascope_token')
    setUser(null)
  }

  const loginDemo = async () => {
    const res = await api.demoLogin()
    setAuth(res.access_token, res.user)
  }

  return (
    <AuthContext.Provider value={{ user, loading, setAuth, logout, loginDemo }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
