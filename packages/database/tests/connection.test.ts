import { EventEmitter } from 'node:events'
import { beforeEach, expect, it, vi } from 'vitest'
import { createDatabase } from '../src/index.js'

const connection = Object.assign(new EventEmitter(), {
  readyState: 0,
  db: { command: vi.fn() },
  openUri: vi.fn(),
  close: vi.fn(),
})
vi.mock('mongoose', () => ({ default: { createConnection: () => connection } }))

beforeEach(() => {
  connection.removeAllListeners()
  connection.readyState = 0
  vi.resetAllMocks()
})

it('skips the driver entirely without configuration', async () => {
  const db = createDatabase('', vi.fn())
  await db.connect()
  expect(connection.openUri).not.toHaveBeenCalled()
  expect(await db.ready()).toBe(false)
  expect(connection.db.command).not.toHaveBeenCalled()
})

it('reuses one connection, checks an actual ping result, and closes cleanly', async () => {
  const onError = vi.fn()
  const uri = 'mongodb://127.0.0.1/test'
  const db = createDatabase(uri, onError)
  connection.openUri.mockResolvedValue(connection)
  await Promise.all([db.connect(), db.connect()])
  connection.readyState = 1
  await db.connect()
  expect(connection.openUri).toHaveBeenCalledTimes(1)
  expect(connection.openUri).toHaveBeenCalledWith(
    uri,
    expect.objectContaining({
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 3000,
      maxPoolSize: 5,
    }),
  )
  connection.db.command.mockResolvedValueOnce({ ok: 1 }).mockRejectedValueOnce(new Error('timeout'))
  expect(await db.ready()).toBe(true)
  expect(connection.db.command).toHaveBeenCalledWith({ ping: 1 }, { timeoutMS: 2000 })
  expect(await db.ready()).toBe(false)
  connection.emit('error', new Error('private-driver-message'))
  expect(onError.mock.calls).toEqual([[]])
  connection.readyState = 0
  expect(await db.ready()).toBe(false)
  await db.close()
  expect(connection.close).toHaveBeenCalledOnce()
})

it('reports a rejected open and its error event only once and allows retry', async () => {
  const onError = vi.fn()
  const db = createDatabase('mongodb://127.0.0.1/test', onError)
  const error = new Error('private-driver-message')
  connection.openUri.mockRejectedValueOnce(error).mockResolvedValueOnce(connection)
  await db.connect()
  connection.emit('error', error)
  expect(onError.mock.calls).toEqual([[]])
  expect(await db.ready()).toBe(false)
  await db.connect()
  expect(connection.openUri).toHaveBeenCalledTimes(2)
  await db.close()
})
