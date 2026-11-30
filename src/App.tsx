import { Alert, AppBar, Button, Container, LinearProgress, Stack, TextField, Toolbar, Typography } from '@mui/material'
import axios from 'axios'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Warehouse from './Warehouse'

function Login() {
  const { session, signIn } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  if (session) return <Navigate to="/" replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      await signIn(String(data.get('username')), String(data.get('password')))
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined
      setError(status === 400 || status === 401
        ? 'Check your username and password.'
        : 'Sign-in is unavailable. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Container component="main" maxWidth="xs" sx={{ py: 6 }}>
      <Stack component="form" onSubmit={submit} spacing={2}>
        <Typography component="h1" variant="h4">Warehouse sign-in</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField label="Username" name="username" autoComplete="username" required />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" variant="contained" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </Stack>
    </Container>
  )
}

function Layout() {
  const { session, signOut } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  if (!session) return <Navigate to="/login" replace />
  const { user } = session

  async function logout() {
    setPending(true)
    setError('')
    try {
      await signOut()
    } catch {
      setError('Could not sign out. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <AppBar position="static">
        <Toolbar component="nav" aria-label="Main" sx={{ flexWrap: 'wrap', gap: 1, py: 1 }}>
          <Button component={Link} to="/" color="inherit">Warehouse</Button>
          <Button component={Link} to="/shuttle" color="inherit">Shuttle</Button>
          {user.role !== 'technician' && <Button component={Link} to="/dashboard" color="inherit">Dashboard</Button>}
          {user.role === 'admin' && <Button component={Link} to="/users" color="inherit">Users</Button>}
          <Typography sx={{ ml: 'auto' }}>{user.username} ({user.role})</Typography>
          <Button color="inherit" disabled={pending} onClick={logout}>Sign out</Button>
        </Toolbar>
      </AppBar>
      <Container component="main" sx={{ py: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <Outlet />
      </Container>
    </>
  )
}

function PendingPage({ title }: { title: string }) {
  return (
    <>
      <Typography component="h1" variant="h4">{title}</Typography>
      <Typography sx={{ mt: 1 }}>This page is still in development.</Typography>
    </>
  )
}

export default function App() {
  const { session, restoring, restoreError, retry } = useAuth()
  if (restoring) return <LinearProgress aria-label="Restoring session" />
  if (restoreError) {
    return (
      <Container component="main" sx={{ py: 4 }}>
        <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>
          Could not restore your session.
        </Alert>
      </Container>
    )
  }

  const role = session?.user.role
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Layout />}>
        <Route index element={<Warehouse />} />
        <Route path="shuttle" element={<PendingPage title="Shuttle" />} />
        <Route path="dashboard" element={
          role === 'admin' || role === 'auditor' ? <PendingPage title="Dashboard" /> : <Navigate to="/" replace />
        } />
        <Route path="users" element={
          role === 'admin' ? <PendingPage title="Users" /> : <Navigate to="/" replace />
        } />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
