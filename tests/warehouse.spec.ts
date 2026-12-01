import { randomUUID } from 'node:crypto'
import { expect, test, type Locator, type Page } from '@playwright/test'

type Role = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN'
type MapData = { locations: { code: string; kind: string; pallet: { id: number; number: string } | null }[] }
type Account = { id: number; username: string }

function env(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

// Keep credential values out of Playwright's input action logs.
async function enterCredential(input: Locator, value: string) {
  await input.evaluate((element: HTMLInputElement, secret) => {
    element.value = secret
    element.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

async function signIn(page: Page, username: string, password: string, valid = true) {
  await page.goto('/login')
  await enterCredential(page.getByLabel('Username'), username)
  await enterCredential(page.getByLabel('Password'), password)
  await page.getByRole('button', { name: 'Sign in' }).click()

  if (valid) await expect(page.getByRole('heading', { name: 'Warehouse', exact: true })).toBeVisible()
  else await expect(page.getByRole('alert')).toHaveText('Check your username and password.')
}

async function signInAs(page: Page, role: Role) {
  await signIn(page, env(`EVAL_${role}_USERNAME`), env(`EVAL_${role}_PASSWORD`))
  return tokenFor(page)
}

async function tokenFor(page: Page) {
  const token = await page.evaluate(() => sessionStorage.getItem('warehouse-token'))
  if (!token) throw new Error('Sign-in did not create a session')
  return token
}

function endpoint(path: string) {
  return new URL(path, env('API_BASE_URL'))
}

async function api(token: string, path: string, method = 'GET', data?: object) {
  return fetch(endpoint(path), {
    method,
    headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  })
}

async function warehouse(token: string): Promise<MapData> {
  const response = await api(token, '/api/warehouse/')
  expect(response.status).toBe(200)
  return response.json()
}

function freeSlot(data: MapData) {
  const slot = data.locations.find(location => location.kind === 'storage' && !location.pallet)
  if (!slot) throw new Error('The test needs one free storage location')
  return slot.code
}

test('sign-in and role navigation use a server-validated session', async ({ page }) => {
  await page.goto('/users')
  await expect(page).toHaveURL(/\/login$/)
  await signIn(page, env('EVAL_AUDITOR_USERNAME'), randomUUID(), false)
  await signInAs(page, 'AUDITOR')
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
  const token = await tokenFor(page)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect((await api(token, '/api/auth/me/')).status).toBe(401)
})

test('technician load and unload reach an independent auditor within five seconds', async ({ page, browser, baseURL }) => {
  const token = await signInAs(page, 'TECHNICIAN')
  const location = freeSlot(await warehouse(token))
  const number = `TEST-${randomUUID()}`
  const barcode = `00${randomUUID()}`
  const observerContext = await browser.newContext({ baseURL })
  try {
    const observer = await observerContext.newPage()
    await signInAs(observer, 'AUDITOR')
    await expect(observer.getByRole('button', { name: `${location} Free` })).toBeVisible()

    await page.getByRole('button', { name: `${location} Free` }).click()
    await page.getByRole('button', { name: 'Load pallet' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Pallet number').fill(number)
    await dialog.getByLabel('Barcode').fill(barcode)
    await dialog.getByLabel('Product name').fill('Test cartons')
    await dialog.getByRole('spinbutton', { name: 'Quantity' }).fill('7')
    const load = page.waitForResponse(response => response.request().method() === 'POST' && response.url() === endpoint('/api/warehouse/load/').href)
    await dialog.getByRole('button', { name: 'Load', exact: true }).click()
    expect((await load).status()).toBe(201)
    await expect(observer.getByRole('button', { name: `${location} Occupied` })).toBeVisible({ timeout: 5000 })
    await expect(page.getByText(barcode, { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Unload pallet' }).click()
    const unload = page.waitForResponse(response => response.request().method() === 'POST' && response.url() === endpoint('/api/warehouse/unload/').href)
    await dialog.getByRole('button', { name: 'Unload', exact: true }).click()
    expect((await unload).status()).toBe(204)
    await expect(observer.getByRole('button', { name: `${location} Free` })).toBeVisible({ timeout: 5000 })
    expect((await warehouse(token)).locations.some(slot => slot.pallet?.number === number)).toBe(false)
  } finally {
    await observerContext.close()
    const owned = (await warehouse(token)).locations.find(slot => slot.pallet?.number === number)
    if (owned?.pallet) {
      const response = await api(token, '/api/warehouse/unload/', 'POST', {
        location: owned.code, pallet_id: owned.pallet.id,
      })
      expect(response.status).toBe(204)
    }
  }
})

test('stock validation and auditor authorization preserve the map', async ({ page, browser, baseURL }) => {
  const technician = await signInAs(page, 'TECHNICIAN')
  const before = await warehouse(technician)
  const data = {
    location: freeSlot(before), number: randomUUID(), barcode: randomUUID(),
    product_name: 'Test cartons', quantity: 5,
  }
  expect((await api(technician, '/api/warehouse/load/', 'POST', { ...data, quantity: 0 })).status).toBe(400)
  expect((await api(technician, '/api/warehouse/load/', 'POST', { ...data, location: 'A1' })).status).toBe(400)
  const occupied = before.locations.find(slot => slot.pallet)
  if (!occupied?.pallet) throw new Error('The demo inventory must have an occupied storage location')
  expect((await api(technician, '/api/warehouse/load/', 'POST', { ...data, location: occupied.code })).status).toBe(409)

  const context = await browser.newContext({ baseURL })
  try {
    const auditorPage = await context.newPage()
    const auditor = await signInAs(auditorPage, 'AUDITOR')
    await expect(auditorPage.getByRole('button', { name: 'A1 Transfer' })).toBeVisible()
    await expect(auditorPage.getByRole('button', { name: 'Load pallet' })).toHaveCount(0)
    expect((await api(auditor, '/api/warehouse/load/', 'POST', data)).status).toBe(403)
    expect((await api(auditor, '/api/warehouse/unload/', 'POST', {
      location: occupied.code, pallet_id: occupied.pallet.id,
    })).status).toBe(403)
    expect(await warehouse(auditor)).toEqual(before)
  } finally {
    await context.close()
  }
})

test('admin creates, resets and deactivates an account', async ({ page, browser, baseURL }) => {
  const admin = await signInAs(page, 'ADMIN')
  await page.getByRole('link', { name: 'Users' }).click()
  const username = `test_${randomUUID()}`
  const oldPassword = randomUUID()
  const newPassword = randomUUID()
  const context = await browser.newContext({ baseURL })
  try {
    await page.getByRole('button', { name: 'Create user' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Username').fill(username)
    await enterCredential(dialog.getByLabel('Initial password'), oldPassword)
    await dialog.getByRole('button', { name: 'Create user' }).click()

    const row = page.getByRole('row', { name: new RegExp(username) })
    await expect(row).toContainText('auditor')
    const user = await context.newPage()
    await signIn(user, username, oldPassword)
    const firstToken = await tokenFor(user)

    await row.getByRole('button', { name: 'Reset password' }).click()
    await enterCredential(dialog.getByLabel('New password'), newPassword)
    await dialog.getByRole('button', { name: 'Reset password' }).click()
    await expect(page.getByRole('alert')).toContainText('Password reset.')
    expect((await api(firstToken, '/api/auth/me/')).status).toBe(401)
    await signIn(user, username, oldPassword, false)
    await signIn(user, username, newPassword)
    const secondToken = await tokenFor(user)

    await row.getByRole('button', { name: 'Deactivate' }).click()
    await dialog.getByRole('button', { name: 'Deactivate user' }).click()
    await expect(row).toContainText('Inactive')
    expect((await api(secondToken, '/api/auth/me/')).status).toBe(401)
    await signIn(user, username, newPassword, false)
  } finally {
    await context.close()
    const response = await api(admin, '/api/users/')
    expect(response.status).toBe(200)
    const accounts: Account[] = await response.json()
    const created = accounts.find(account => account.username === username)
    if (created) {
      const cleanup = await api(admin, `/api/users/${created.id}/`, 'PATCH', { is_active: false })
      expect(cleanup.status).toBe(200)
    }
  }
})

test('auditor sees database-backed shuttle and seven-day occupancy on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await signInAs(page, 'AUDITOR')
  await page.getByRole('link', { name: 'Shuttle' }).click()
  await expect(page.getByRole('heading', { name: 'SH-01' })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Battery percentage' })).toHaveAttribute('aria-valuenow', '86')
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Seven-day occupancy' })).toBeVisible()
  await page.getByText('Daily values', { exact: true }).click()
  const days = page.getByRole('table', { name: 'Daily occupancy' }).locator('tbody tr')
  await expect(days).toHaveCount(7)
  for (const row of await days.all()) {
    const [, occupied, free] = await row.getByRole('cell').allTextContents()
    expect(Number(occupied) + Number(free)).toBe(24)
  }
  await expect(page.getByRole('table', { name: 'Current inventory' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
