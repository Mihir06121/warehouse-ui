import { Box, Button, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import DataStatus from './DataStatus'
import { useApiData } from './useApiData'

type Day = { date: string; occupied: number; free: number }
type Pallet = { id: number; location: string; number: string; barcode: string; product_name: string; quantity: number }
type DashboardData = { occupied: number; free: number; history: Day[]; inventory: Pallet[] }

const shortDate = (day: string) => day.slice(5).split('-').reverse().join('/')

export default function Dashboard() {
  const { data, error, refresh } = useApiData<DashboardData>('/api/dashboard/')
  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography component="h1" variant="h4">Dashboard</Typography>
        <Button onClick={refresh}>Refresh</Button>
      </Stack>
      <DataStatus error={error} loading={!data} retry={refresh} name="dashboard" />
      {data && (
        <>
          <Typography>{data.occupied} occupied · {data.free} free</Typography>
          <Box component="section" aria-labelledby="occupancy-title">
            <Typography id="occupancy-title" component="h2" variant="h6">Seven-day occupancy</Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Previous days show end-of-day occupancy in IST. Today shows current stock. Initial history uses synthetic movements.
            </Typography>
            <Box sx={{ height: 260, minWidth: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.history}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={shortDate} interval={0} tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 24]} ticks={[0, 6, 12, 18, 24]} width={28} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="occupied" stackId="capacity" name="Occupied" fill="#b91c1c" />
                  <Bar dataKey="free" stackId="capacity" name="Free" fill="#15803d" />
                </BarChart>
              </ResponsiveContainer>
            </Box>
            <details>
              <summary>Daily values</summary>
              <TableContainer>
                <Table size="small" aria-label="Daily occupancy">
                  <TableHead><TableRow><TableCell>Date</TableCell><TableCell>Occupied</TableCell><TableCell>Free</TableCell></TableRow></TableHead>
                  <TableBody>
                    {data.history.map(day => (
                      <TableRow key={day.date}><TableCell>{day.date}</TableCell><TableCell>{day.occupied}</TableCell><TableCell>{day.free}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </details>
          </Box>
          <Box component="section" aria-labelledby="inventory-title">
            <Typography id="inventory-title" component="h2" variant="h6">Current inventory</Typography>
            {data.inventory.length === 0 ? <Typography>No pallets in storage.</Typography> : (
              <TableContainer>
                <Table size="small" aria-label="Current inventory">
                  <TableHead>
                    <TableRow>{['Location', 'Pallet number', 'Barcode', 'Product', 'Quantity'].map(label =>
                      <TableCell key={label}>{label}</TableCell>
                    )}</TableRow>
                  </TableHead>
                  <TableBody>
                    {data.inventory.map(pallet => (
                      <TableRow key={pallet.id}>
                        <TableCell>{pallet.location}</TableCell><TableCell>{pallet.number}</TableCell>
                        <TableCell>{pallet.barcode}</TableCell><TableCell>{pallet.product_name}</TableCell>
                        <TableCell>{pallet.quantity}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </>
      )}
    </Stack>
  )
}
