import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material'
import axios from 'axios'
import { useState, type FormEvent } from 'react'
import { api, authorization, useAuth } from './auth'
import DataStatus from './DataStatus'
import { useApiData } from './useApiData'

type User = { id: number; username: string; role: 'admin' | 'auditor' | 'technician'; is_active: boolean }
type Action = { kind: 'create' } | { kind: 'role' | 'password' | 'deactivate'; user: User }

const actionLabels = {
  create: 'Create user',
  role: 'Change role',
  password: 'Reset password',
  deactivate: 'Deactivate user',
}

export default function Users() {
  const { session, clearSession } = useAuth()
  const { data, error, refresh } = useApiData<User[]>('/api/users/')
  const [action, setAction] = useState<Action | null>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')

  function open(next: Action) {
    setMessage('')
    setProblem('')
    setAction(next)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !action || pending) return
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const config = { headers: authorization(session.token) }
    setPending(true)
    setProblem('')
    try {
      switch (action.kind) {
        case 'create':
          await api.post('/api/users/', form, config)
          setMessage('User created.')
          break
        case 'role':
          await api.patch(`/api/users/${action.user.id}/`, { role: form.role }, config)
          setMessage('Role updated.')
          break
        case 'password':
          await api.post(`/api/users/${action.user.id}/reset-password/`, { password: form.password }, config)
          setMessage('Password reset. Existing sessions have been revoked.')
          break
        case 'deactivate':
          await api.patch(`/api/users/${action.user.id}/`, { is_active: false }, config)
          setMessage('User access removed.')
          break
      }
      setAction(null)
      refresh()
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) clearSession()
      else setProblem(userError(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography component="h1" variant="h4">Users</Typography>
        <Button variant="contained" onClick={() => open({ kind: 'create' })}>Create user</Button>
      </Stack>
      {message && <Alert severity="success">{message}</Alert>}
      <DataStatus error={error} loading={!data} retry={refresh} name="users" />
      {data && (
        <TableContainer>
          <Table size="small" aria-label="User accounts">
            <TableHead>
              <TableRow>{['Username', 'Role', 'Access', 'Actions'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {data.map(user => (
                <TableRow key={user.id}>
                  <TableCell component="th" scope="row">{user.username}</TableCell>
                  <TableCell>{user.role}</TableCell>
                  <TableCell>{user.is_active ? 'Active' : 'Inactive'}</TableCell>
                  <TableCell>
                    {user.role !== 'admin' && (
                      <Stack direction="row" spacing={1}>
                        <Button size="small" onClick={() => open({ kind: 'role', user })}>Change role</Button>
                        <Button size="small" onClick={() => open({ kind: 'password', user })}>Reset password</Button>
                        {user.is_active && <Button size="small" color="error" onClick={() => open({ kind: 'deactivate', user })}>Deactivate</Button>}
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {action && (
        <Dialog open fullWidth maxWidth="xs" onClose={pending ? undefined : () => setAction(null)} aria-labelledby="user-action-title">
          <form onSubmit={submit}>
            <DialogTitle id="user-action-title">{actionLabels[action.kind]}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {problem && <Alert severity="error">{problem}</Alert>}
                {action.kind !== 'create' && <Typography>{action.user.username}</Typography>}
                {action.kind === 'create' && (
                  <TextField label="Username" name="username" autoFocus required disabled={pending}
                    slotProps={{ htmlInput: { maxLength: 150 } }} />
                )}
                {(action.kind === 'create' || action.kind === 'role') && (
                  <TextField select label="Role" name="role" defaultValue={action.kind === 'role' ? action.user.role : 'auditor'} disabled={pending}>
                    <MenuItem value="auditor">Auditor</MenuItem>
                    <MenuItem value="technician">Technician</MenuItem>
                  </TextField>
                )}
                {(action.kind === 'create' || action.kind === 'password') && (
                  <TextField label={action.kind === 'create' ? 'Initial password' : 'New password'}
                    type="password" name="password" autoComplete="new-password" required disabled={pending}
                    slotProps={{ htmlInput: { minLength: 8, maxLength: 128 } }} />
                )}
                {action.kind === 'deactivate' && <Typography>Remove sign-in access and revoke existing sessions?</Typography>}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setAction(null)} disabled={pending}>Cancel</Button>
              <Button type="submit" variant="contained" color={action.kind === 'deactivate' ? 'error' : 'primary'} disabled={pending}>
                {pending ? 'Saving…' : actionLabels[action.kind]}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </Stack>
  )
}

function userError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (typeof data?.detail === 'string') return data.detail
    for (const field of ['username', 'role', 'password', 'non_field_errors']) {
      if (typeof data?.[field]?.[0] === 'string') return data[field].join(' ')
    }
  }
  return 'The account change could not be confirmed. Check the user list before retrying.'
}
