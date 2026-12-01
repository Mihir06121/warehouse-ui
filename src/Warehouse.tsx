import { Alert, Box, Button, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import axios from 'axios'
import { Fragment, useEffect, useState } from 'react'
import { api, authorization, useAuth } from './auth'
import StockDialog, { type StockAction } from './StockDialog'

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

  const [action, setAction] = useState<StockAction | null>(null)
  const [pending, setPending] = useState(false)
  const [operationError, setOperationError] = useState('')
  const [message, setMessage] = useState('')
  const canOperate = session?.user.role === 'admin' || session?.user.role === 'technician'

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    let timer: number | undefined

    async function fetchMap(token: string) {
      try {
        const { data } = await api.get<{ locations: Location[] }>('/api/warehouse/', {
          headers: authorization(token),
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setLocations(data.locations)
        setError(false)
      } catch (error) {
        if (controller.signal.aborted) return
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          clearSession()
          return
        }
        setError(true)
      }

      if (!controller.signal.aborted && !document.hidden) {
        timer = window.setTimeout(() => void fetchMap(token), 2500)
      }
    }

    function onVisibilityChange() {
      if (!document.hidden) setAttempt(value => value + 1)
    }

    void fetchMap(token)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [token, attempt, clearSession])

  const occupied = locations.filter(location => location.pallet).length
  const freeLocations = locations.filter(location => slotState(location) === 'Free').map(location => location.code)
  const active = locations.find(location => location.code === selected)

  function openStockDialog(next: StockAction) {
    setMessage('')
    setOperationError('')
    setAction(next)
  }

  async function submitStock(data: Record<string, FormDataEntryValue | number>) {
    if (!token || !action || pending) return
    setPending(true)
    setOperationError('')
    try {
      await api.post(`/api/warehouse/${action.kind}/`, data, { headers: authorization(token) })
      setSelected(String(data.location))
      setMessage(action.kind === 'load'
        ? `Pallet loaded into ${data.location}.`
        : `Pallet from ${data.location} unloaded and removed from stock.`)
      setAction(null)
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearSession()
        return
      }
      setOperationError(stockError(error))
    } finally {
      setPending(false)
      setAttempt(value => value + 1)
    }
  }

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">Warehouse</Typography>
      {message && <Alert severity="success">{message}</Alert>}
      {error && (
        <Alert severity="error" action={<Button onClick={() => {
          setError(false)
          setAttempt(value => value + 1)
        }}>Retry</Button>}>
          {locations.length ? 'Could not refresh the warehouse map. The displayed data may be stale.' : 'Could not load the warehouse map.'}
        </Alert>
      )}
      {!locations.length && !error && <LinearProgress aria-label="Loading warehouse" />}
      {locations.length > 0 && (
        <>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
            <Typography>{occupied} occupied · {freeLocations.length} free</Typography>
            {canOperate && (
              <Button variant="contained" disabled={!freeLocations.length} onClick={() => openStockDialog({
                kind: 'load', location: active && slotState(active) === 'Free' ? active.code : undefined,
              })}>Load pallet</Button>
            )}
          </Stack>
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
          {canOperate && active?.pallet && (
            <Box>
              <Button variant="outlined" onClick={() => {
                const pallet = active.pallet
                if (pallet) openStockDialog({ kind: 'unload', location: active.code, palletId: pallet.id, number: pallet.number })
              }}>Unload pallet</Button>
            </Box>
          )}
          {action && (
            <StockDialog action={action} freeLocations={freeLocations} pending={pending} error={operationError}
              onClose={() => setAction(null)} onSubmit={submitStock} />
          )}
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


function stockError(error: unknown) {
  if (!axios.isAxiosError(error) || !error.response) {
    return 'The result could not be confirmed. Check the refreshed map before retrying.'
  }
  const data = error.response.data
  if (typeof data?.detail === 'string') return data.detail
  if (error.response.status === 400 && data && typeof data === 'object') {
    const fields = { location: 'Destination', number: 'Pallet number', barcode: 'Barcode', product_name: 'Product name', quantity: 'Quantity' }
    const messages = Object.entries(fields).flatMap(([key, label]) => {
      const value: unknown = data[key]
      return Array.isArray(value) && typeof value[0] === 'string' ? [`${label}: ${value[0]}`] :
        typeof value === 'string' ? [`${label}: ${value}`] : []
    })
    if (messages.length) return messages.join(' ')
  }
  return 'The operation could not be completed. Check the refreshed map before retrying.'
}
