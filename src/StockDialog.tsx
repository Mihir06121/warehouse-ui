import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material'
import { useState, type FormEvent } from 'react'

export type StockAction =
  | { kind: 'load'; location?: string }
  | { kind: 'unload'; location: string; palletId: number; number: string }

type Props = {
  action: StockAction
  freeLocations: string[]
  pending: boolean
  error: string
  onClose: () => void
  onSubmit: (data: Record<string, FormDataEntryValue | number>) => void
}

export default function StockDialog({ action, freeLocations, pending, error, onClose, onSubmit }: Props) {
  const loading = action.kind === 'load'
  const [destination, setDestination] = useState(loading ? action.location ?? '' : '')
  const availableDestination = freeLocations.includes(destination) ? destination : ''

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    onSubmit(action.kind === 'load'
      ? Object.fromEntries(new FormData(event.currentTarget))
      : { location: action.location, pallet_id: action.palletId })
  }

  return (
    <Dialog open fullWidth maxWidth="xs" onClose={pending ? undefined : onClose} aria-labelledby="stock-dialog-title">
      <form onSubmit={submit}>
        <DialogTitle id="stock-dialog-title">{loading ? 'Load pallet' : 'Unload pallet'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {loading ? (
              <>
                <TextField label="Pallet number" name="number" autoFocus required disabled={pending} slotProps={{ htmlInput: { maxLength: 64 } }} />
                <TextField label="Barcode" name="barcode" required disabled={pending} slotProps={{ htmlInput: { maxLength: 64 } }} />
                <TextField label="Product name" name="product_name" required disabled={pending} slotProps={{ htmlInput: { maxLength: 120 } }} />
                <TextField label="Quantity" name="quantity" type="number" required disabled={pending} slotProps={{ htmlInput: { min: 1, max: 2147483647, step: 1 } }} />
                <TextField
                  select label="Destination" name="location"
                  value={availableDestination}
                  onChange={event => setDestination(event.target.value)}
                  required disabled={pending}
                >
                  {freeLocations.map(code => <MenuItem key={code} value={code}>{code}</MenuItem>)}
                </TextField>
              </>
            ) : (
              <div>Return pallet {action.number} from {action.location} to A1 and remove it from stock?</div>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={pending || (loading && !availableDestination)}>
            {pending ? 'Saving…' : loading ? 'Load' : 'Unload'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
