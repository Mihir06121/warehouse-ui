import { Alert, Button, LinearProgress } from '@mui/material'

export default function DataStatus({ error, loading, retry, name }: {
  error: boolean
  loading: boolean
  retry: () => void
  name: string
}) {
  if (error) {
    return (
      <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>
        Could not load {name}.
      </Alert>
    )
  }
  return loading ? <LinearProgress aria-label={`Loading ${name}`} /> : null
}
