import { Alert, Box, Button, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import axios from 'axios'
import { Fragment, useEffect, useState } from 'react'
import { api, authorization, useAuth } from './auth'

type Pallet = {
  id: number
  number: string
  barcode: string
  product_name: string
  quantity: number
  loaded_at: string
}

type Location = { code: string; kind: 'storage' | 'transfer'; pallet: Pallet | null }
type SlotState = 'Transfer' | 'Occupied' | 'Free'

const colors = {
  Transfer: { background: '#dbeafe', foreground: '#1e3a8a' },
  Occupied: { background: '#fee2e2', foreground: '#991b1b' },
  Free: { background: '#dcfce7', foreground: '#166534' },
}

function slotState(location: Location): SlotState {
  if (location.kind === 'transfer') return 'Transfer'
  return location.pallet ? 'Occupied' : 'Free'
}

export default function Warehouse() {
  const { session, clearSession } = useAuth()
  const token = session?.token
  const [locations, setLocations] = useState<Location[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api.get<{ locations: Location[] }>('/api/warehouse/', {
      headers: authorization(token),
      signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setLocations(data.locations)
    }).catch(error => {
      if (controller.signal.aborted) return
      if (axios.isAxiosError(error) && error.response?.status === 401) clearSession()
      else setError(true)
    })
    return () => controller.abort()
  }, [token, attempt, clearSession])

  const occupied = locations.filter(location => location.pallet).length
  const free = locations.filter(location => slotState(location) === 'Free').length
  const active = locations.find(location => location.code === selected)

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">Warehouse</Typography>
      {error && (
        <Alert severity="error" action={<Button onClick={() => {
          setError(false)
          setAttempt(value => value + 1)
        }}>Retry</Button>}>
          Could not load the warehouse map.
        </Alert>
      )}
      {!locations.length && !error && <LinearProgress aria-label="Loading warehouse" />}
      {locations.length > 0 && (
        <>
          <Typography>{occupied} occupied · {free} free</Typography>
          <Stack direction="row" spacing={1} aria-label="Map legend">
            {(['Free', 'Occupied', 'Transfer'] as const).map(state => (
              <Box key={state} sx={{ px: 1, borderRadius: 1, bgcolor: colors[state].background, color: colors[state].foreground }}>
                {state}
              </Box>
            ))}
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(16px, auto) repeat(5, minmax(0, 1fr))', gap: { xs: 0.5, sm: 1 }, maxWidth: 680, alignItems: 'center', textAlign: 'center' }} aria-label="Warehouse map">
            <span />
            {'ABCDE'.split('').map(column => <strong key={column}>{column}</strong>)}
            {[1, 2, 3, 4, 5].map(row => (
              <Fragment key={row}>
                <strong>{row}</strong>
                {locations.filter(location => location.code.endsWith(String(row))).map(location => {
                  const state = slotState(location)
                  return (
                    <Button
                      key={location.code}
                      variant={selected === location.code ? 'outlined' : 'text'}
                      aria-pressed={selected === location.code}
                      onClick={() => setSelected(location.code)}
                      sx={{ minWidth: 0, minHeight: 56, px: 0, flexDirection: 'column', textTransform: 'none', borderColor: colors[state].foreground, bgcolor: colors[state].background, color: colors[state].foreground }}
                    >
                      <strong>{location.code}</strong>
                      <Box component="span" sx={{ fontSize: { xs: '0.65rem', sm: '0.85rem' } }}>{state}</Box>
                    </Button>
                  )
                })}
              </Fragment>
            ))}
          </Box>
          {active && <LocationDetails location={active} />}
        </>
      )}
    </Stack>
  )
}

function LocationDetails({ location }: { location: Location }) {
  const { pallet } = location
  return (
    <Paper component="section" variant="outlined" sx={{ p: 2, maxWidth: 680 }}>
      <Typography component="h2" variant="h6">{location.code} · {slotState(location)}</Typography>
      {pallet && (
        <Box component="dl" sx={{
          display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 1, mt: 1, mb: 0,
          '& dd': { m: 0, overflowWrap: 'anywhere' },
        }}>
          <dt>Pallet number</dt><dd>{pallet.number}</dd>
          <dt>Barcode</dt><dd>{pallet.barcode}</dd>
          <dt>Product</dt><dd>{pallet.product_name}</dd>
          <dt>Quantity</dt><dd>{pallet.quantity}</dd>
          <dt>Loaded</dt><dd>{new Date(pallet.loaded_at).toLocaleString()}</dd>
        </Box>
      )}
    </Paper>
  )
}
