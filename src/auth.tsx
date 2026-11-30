import axios from 'axios'
import { createContext, useContext, useCallback, useEffect, useState, type ReactNode } from 'react'

type Role = 'admin' | 'auditor' | 'technician'
type User = { id: number; username: string; role: Role }
type Session = { token: string; user: User }

const storageKey = 'warehouse-token'
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000',
  timeout: 10000,
})
export const authorization = (token: string) => ({ Authorization: `Token ${token}` })

type Auth = {
  session: Session | null
  restoring: boolean
  restoreError: boolean
  retry: () => void
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  clearSession: () => void
}

const AuthContext = createContext<Auth | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider is required')
  return auth
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [restoring, setRestoring] = useState(() => Boolean(sessionStorage.getItem(storageKey)))
  const [restoreError, setRestoreError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const token = sessionStorage.getItem(storageKey)
    if (!token) return
    const controller = new AbortController()

    async function restore(token: string) {
      try {
        const response = await api.get<User>('/api/auth/me/', {
          headers: authorization(token),
          signal: controller.signal,
        })
        if (!controller.signal.aborted) setSession({ token, user: response.data })
      } catch (error) {
        if (controller.signal.aborted) return
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          sessionStorage.removeItem(storageKey)
        } else {
          setRestoreError(true)
        }
      } finally {
        if (!controller.signal.aborted) setRestoring(false)
      }
    }

    void restore(token)
    return () => controller.abort()
  }, [attempt])

  async function signIn(username: string, password: string) {
    const { data } = await api.post<Session>('/api/auth/login/', { username, password })
    sessionStorage.setItem(storageKey, data.token)
    setSession(data)
  }

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(storageKey)
    setSession(null)
  }, [])

  async function signOut() {
    if (!session) return
    try {
      await api.post('/api/auth/logout/', null, { headers: authorization(session.token) })
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error
    }
    clearSession()
  }

  function retry() {
    setRestoreError(false)
    setRestoring(true)
    setAttempt(previous => previous + 1)
  }

  return (
    <AuthContext.Provider value={{ session, restoring, restoreError, retry, signIn, signOut, clearSession }}>
      {children}
    </AuthContext.Provider>
  )
}
