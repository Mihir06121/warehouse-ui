import axios from 'axios'
import { useEffect, useState } from 'react'
import { api, authorization, useAuth } from './auth'

export function useApiData<T>(path: string) {
  const { session, clearSession } = useAuth()
  const token = session?.token
  const [data, setData] = useState<T>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api.get<T>(path, { headers: authorization(token), signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) setData(response.data)
      })
      .catch(error => {
        if (controller.signal.aborted) return
        if (axios.isAxiosError(error) && error.response?.status === 401) clearSession()
        else setError(true)
      })
    return () => controller.abort()
  }, [attempt, clearSession, path, token])

  function refresh() {
    setError(false)
    setAttempt(value => value + 1)
  }

  return { data, error, refresh }
}
