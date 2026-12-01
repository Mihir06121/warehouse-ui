import { LinearProgress, Paper, Stack, Typography } from '@mui/material'
import DataStatus from './DataStatus'
import { useApiData } from './useApiData'

type ShuttleData = { identifier: string; status: string; battery: number }

export default function Shuttle() {
  const { data, error, refresh } = useApiData<ShuttleData>('/api/shuttle/')
  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">Shuttle</Typography>
      <DataStatus error={error} loading={!data} retry={refresh} name="shuttle status" />
      {data && (
        <Paper variant="outlined" sx={{ p: 2, maxWidth: 420 }}>
          <Stack spacing={1}>
            <Typography component="h2" variant="h6">{data.identifier}</Typography>
            <Typography>Status · {data.status}</Typography>
            <Typography>Battery · {data.battery}%</Typography>
            <LinearProgress variant="determinate" value={data.battery} aria-label="Battery percentage" />
          </Stack>
        </Paper>
      )}
    </Stack>
  )
}
