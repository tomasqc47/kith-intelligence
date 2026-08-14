import { Hono } from 'hono'
import { runEtl } from '../etl/index.js'
import { prisma } from '@meridian/reporting'

export const etlRouter = new Hono()

// Auth is enforced globally in src/index.ts (requireAuth) — the old
// per-router ETL_SECRET check lived here and is superseded by it.

etlRouter.post('/trigger', async (c) => {
  runEtl('MANUAL').catch(console.error)
  return c.json({ message: 'ETL started' }, 202)
})

etlRouter.get('/status', async (c) => {
  const lastRun = await (prisma as any).etlRun.findFirst({
    orderBy: { startedAt: 'desc' },
  })

  // Serialize BigInt fields to strings
  return c.json(JSON.parse(JSON.stringify(lastRun, (_, v) =>
    typeof v === 'bigint' ? v.toString() : v
  )))
})