// etl/utils/logger.ts
// Simple structured logger for ETL runs.
// Prefixes every line with a timestamp and phase label.

export type LogLevel = 'info' | 'warn' | 'error'

export interface EtlLogger {
  info:  (msg: string) => void
  warn:  (msg: string) => void
  error: (msg: string, err?: unknown) => void
}

export function createLogger(phase: string): EtlLogger {
  const prefix = () => `[${new Date().toISOString()}] [${phase}]`

  return {
    info:  (msg)       => console.log(`${prefix()} INFO  ${msg}`),
    warn:  (msg)       => console.warn(`${prefix()} WARN  ${msg}`),
    error: (msg, err)  => {
      console.error(`${prefix()} ERROR ${msg}`)
      if (err instanceof Error) console.error(err.stack)
      else if (err !== undefined) console.error(err)
    },
  }
}