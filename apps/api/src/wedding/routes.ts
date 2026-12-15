import { timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import type { Success, WeddingEvent, WeddingSchedule, WeddingWorkspace } from '@mmm/contracts'
import type {
  AccountProfiles,
  FamilyInvites,
  FamilyRole,
  StoredWedding,
  WeddingAccess,
  WeddingEvents,
  WeddingWorkspaces,
} from '@mmm/database'
import { familyRoles } from '@mmm/database'
import type { createSessionVerifier } from '../auth/session.js'
import { initialProfile, queryProfile } from '../auth/profile.js'
import { AppError } from '../errors/app-error.js'
import type { makeInviteMailer } from './invite-email.js'

const text = z.string().trim().min(1).max(160)
const details = z.object({
  brideName: text,
  groomName: text,
  weddingDate: z.iso.date(),
  timezone: z.enum(['Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'America/New_York']),
  venue: z.object({ name: text, address: text, city: text }),
})
const workspaceId = z.string().regex(/^[0-9a-f]{24}$/i)
const missing = () => new AppError(404, 'NOT_FOUND', 'Wedding workspace not found')

function present(
  wedding: StoredWedding,
  access: WeddingAccess,
  role?: FamilyRole,
): WeddingWorkspace {
  return {
    id: wedding._id.toHexString(),
    access,
    ...(role && { role }),
    brideName: wedding.brideName,
    groomName: wedding.groomName,
    weddingDate: wedding.weddingDate.toISOString().slice(0, 10),
    timezone: wedding.timezone,
    venue: {
      name: wedding.venue.name,
      address: wedding.venue.address,
      city: wedding.venue.city ?? '',
    },
  }
}

export function weddingRoutes(
  verify: ReturnType<typeof createSessionVerifier>,
  profiles?: AccountProfiles,
  workspaces?: WeddingWorkspaces,
  invites?: FamilyInvites,
  mailer?: ReturnType<typeof makeInviteMailer>,
  inviteWebSecret = '',
  events?: WeddingEvents,
) {
  const routes = Router()
  async function activeAccount(authorization: string | undefined) {
    const identity = await verify(authorization)
    const profile = await queryProfile(profiles && (() => profiles.find(identity)))
    if (!profile || profile.status !== 'active')
      throw new AppError(403, 'FORBIDDEN', 'An active account profile is required')
    return { id: profile._id, user: identity.user }
  }

  const run = <T>(operation: (store: WeddingWorkspaces) => Promise<T>) =>
    queryProfile(workspaces && (() => operation(workspaces)), 'Wedding workspaces unavailable')

  routes.get('/tenants', async (req, res) => {
    const account = await activeAccount(req.get('Authorization'))
    const weddings = await run((store) => store.list(account.id))
    res.json({
      data: weddings.map(({ wedding, access, role }) => present(wedding, access, role)),
    } satisfies Success<WeddingWorkspace[]>)
  })
  routes.get('/tenants/:tenantId', async (req, res) => {
    const account = await activeAccount(req.get('Authorization'))
    const id = workspaceId.safeParse(req.params.tenantId)
    if (!id.success) throw missing()
    const workspace = await run((store) => store.find(account.id, id.data))
    if (!workspace) throw missing()
    res.json({
      data: present(workspace.wedding, workspace.access, workspace.role),
    } satisfies Success<WeddingWorkspace>)
  })
  routes.post('/tenants', async (req, res) => {
    const owner = (await activeAccount(req.get('Authorization'))).id
    const key = z.uuid().safeParse(req.get('Idempotency-Key'))
    if (!key.success)
      throw new AppError(400, 'INVALID_REQUEST', 'A valid idempotency key is required')
    const input = details.safeParse(req.body)
    if (!input.success) throw new AppError(422, 'VALIDATION_FAILED', 'Invalid wedding details')
    const result = await run((store) => store.create(owner, key.data.toLowerCase(), input.data))
    if (result.conflict)
      throw new AppError(
        409,
        'IDEMPOTENCY_CONFLICT',
        'The request key was used for different details',
      )
    const workspace = result.created
      ? { wedding: result.wedding, access: 'owner' as const }
      : await run((store) => store.find(owner, result.wedding._id.toHexString()))
    if (workspace?.access !== 'owner') throw missing()
    res.status(result.created ? 201 : 200).json({
      data: present(workspace.wedding, workspace.access),
    } satisfies Success<WeddingWorkspace>)
  })

  const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
  const group = z.enum(['bride', 'groom', 'common'])
  const role = z.enum(familyRoles)
  const eventPath = '/tenants/:tenantId/events'
  const eventInput = z.object({
    name: text,
    date: z.iso.date(),
    time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    venue: text,
    group,
    templateKey: z.enum(['haldi', 'mehendi', 'sangeet', 'ceremony', 'reception']).optional(),
  })
  const runEvents = <T>(operation: (store: WeddingEvents) => Promise<T>) =>
    queryProfile(events && (() => operation(events)), 'Wedding events unavailable')

  routes.get(eventPath, async (req, res) => {
    const { id: userId } = await activeAccount(req.get('Authorization'))
    const id = workspaceId.safeParse(req.params.tenantId)
    if (!id.success) throw missing()
    const data = await runEvents((store) => store.list(userId, id.data))
    if (!data) throw missing()
    res.json({ data } satisfies Success<WeddingSchedule>)
  })
  for (const method of ['post', 'patch'] as const) {
    routes[method](method === 'post' ? eventPath : eventPath + '/:eventId', async (req, res) => {
      const { id: userId } = await activeAccount(req.get('Authorization'))
      const id = workspaceId.safeParse(req.params.tenantId)
      if (!id.success) throw missing()
      const input = eventInput.safeParse(req.body)
      if (!input.success) throw new AppError(422, 'VALIDATION_FAILED', 'Invalid event details')
      const key = z.uuid().safeParse(req.get('Idempotency-Key'))
      const eventId = workspaceId.safeParse(req.params.eventId)
      const version = Number(req.get('If-Match')?.match(/^"([1-9]\d*)"$/)?.[1])
      if (method === 'post' && !key.success)
        throw new AppError(400, 'INVALID_REQUEST', 'A valid idempotency key is required')
      if (method === 'patch' && !eventId.success) throw missing()
      if (method === 'patch' && !Number.isSafeInteger(version))
        throw new AppError(428, 'PRECONDITION_REQUIRED', 'A valid event version is required')
      const operation =
        method === 'post' && key.success
          ? { key: key.data.toLowerCase() }
          : eventId.success
            ? { eventId: eventId.data, version }
            : null
      if (!operation) throw missing()
      const result = await runEvents((store) => store.save(userId, id.data, input.data, operation))
      if (result.status === 'missing') throw missing()
      if (result.status === 'invalid')
        throw new AppError(422, 'VALIDATION_FAILED', 'Invalid group or local event time')
      if (result.status === 'stale')
        throw new AppError(409, 'VERSION_CONFLICT', 'Event has changed')
      if (result.status === 'conflict')
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'The request key was used for different details',
        )
      res
        .set('ETag', '"' + result.event.version + '"')
        .status(result.status === 'created' ? 201 : 200)
        .json({
          data: result.event,
        } satisfies Success<WeddingEvent>)
    })
  }
  const inviteInput = z.object({
    email,
    group,
    role: role.default('family_member'),
    replacePending: z.boolean().default(false),
    delivery: z.enum(['link', 'email']).default('link'),
    locale: z.enum(['en', 'hi']).default('en'),
  })
  const acceptInput = z.object({ token: z.string().regex(/^[\w-]{43}$/) })
  const inviteUnavailable = 'Family invitations unavailable'
  const familyUnavailable = 'Family membership is unavailable'
  const unavailableRecord = () => new AppError(404, 'NOT_FOUND', 'Family record not found')
  for (const resource of ['members', 'member-invites'] as const) {
    routes.get('/tenants/:tenantId/' + resource, async (req, res) => {
      const account = await activeAccount(req.get('Authorization'))
      const id = workspaceId.safeParse(req.params.tenantId)
      if (!id.success) throw missing()
      const data = await queryProfile(
        invites && (() => invites.roster(account.id, id.data, resource === 'member-invites')),
        familyUnavailable,
      )
      if (!data) throw missing()
      res.set('Cache-Control', 'private, no-store').json({ data })
    })
  }
  const memberRoute = '/tenants/:tenantId/members/:recordId'
  const invitationRoute = '/tenants/:tenantId/member-invites/:recordId'
  const recordParams = z.object({ tenantId: workspaceId, recordId: workspaceId })
  const accessInput = z.object({ group, role })
  for (const method of ['patch', 'delete'] as const) {
    routes[method](memberRoute, async (req, res) => {
      const account = await activeAccount(req.get('Authorization'))
      const ids = recordParams.safeParse(req.params)
      if (!ids.success) throw unavailableRecord()
      const access = method === 'patch' ? accessInput.safeParse(req.body) : undefined
      if (access && !access.success)
        throw new AppError(422, 'VALIDATION_FAILED', 'Invalid role or family group')
      const { tenantId, recordId } = ids.data
      const changed = await queryProfile(
        invites && (() => invites.manageMember(account.id, tenantId, recordId, access?.data)),
        familyUnavailable,
      )
      if (!changed) throw unavailableRecord()
      res.status(204).end()
    })
  }
  routes.delete(invitationRoute, async (req, res) => {
    const account = await activeAccount(req.get('Authorization'))
    const ids = recordParams.safeParse(req.params)
    if (!ids.success) throw unavailableRecord()
    const { tenantId, recordId } = ids.data
    const result = await queryProfile(
      invites && (() => invites.manageInvitation(account.id, tenantId, recordId, false)),
      inviteUnavailable,
    )
    if (!result) throw unavailableRecord()
    res.status(204).end()
  })
  routes.post(invitationRoute + '/resend', async (req, res) => {
    const account = await activeAccount(req.get('Authorization'))
    const ids = recordParams.safeParse(req.params)
    if (!ids.success) throw unavailableRecord()
    const input = inviteInput.pick({ locale: true }).safeParse(req.body)
    if (!input.success) throw new AppError(422, 'VALIDATION_FAILED', 'Invalid invitation language')
    const { tenantId, recordId } = ids.data
    const result = await queryProfile(
      invites && (() => invites.manageInvitation(account.id, tenantId, recordId, true)),
      inviteUnavailable,
    )
    if (!result || !result.token) throw unavailableRecord()
    const delivery = mailer
      ? await mailer(result.email, result.token, input.data.locale)
      : { delivery: 'unconfigured' as const }
    res.set('Cache-Control', 'private, no-store').json({
      data: { token: result.token, expiresAt: result.expiresAt, ...delivery },
    })
  })
  // The emailed token grants access to this invitation only. Neither route accepts an email lookup.
  for (const operation of ['preview', 'continue'] as const) {
    routes.post('/member-invites/' + operation, async (req, res) => {
      if (operation === 'continue') {
        const provided = Buffer.from(req.get('X-Invite-Web-Secret') ?? '')
        const expected = Buffer.from(inviteWebSecret)
        if (
          !expected.length ||
          provided.length !== expected.length ||
          !timingSafeEqual(provided, expected)
        )
          throw new AppError(404, 'NOT_FOUND', 'Route not found')
      }
      const input = acceptInput.safeParse(req.body)
      if (!input.success) throw new AppError(422, 'VALIDATION_FAILED', 'Invalid invitation')
      const data = await queryProfile(
        invites && (() => invites.inspect(input.data.token, operation === 'continue')),
        inviteUnavailable,
      )
      if (!data) throw new AppError(410, 'INVITE_EXPIRED', 'Invitation is unavailable')
      res.json({ data })
    })
  }
  routes.post('/tenants/:tenantId/member-invites', async (req, res) => {
    const account = await activeAccount(req.get('Authorization'))
    const id = workspaceId.safeParse(req.params.tenantId)
    if (!id.success) throw missing()
    const input = inviteInput.safeParse(req.body)
    if (!input.success || input.data.email === email.safeParse(account.user.email).data)
      throw new AppError(422, 'VALIDATION_FAILED', 'Enter another email and select a family group')
    const data = await queryProfile(
      invites && (() => invites.create(account.id, id.data, input.data)),
      inviteUnavailable,
    )
    if (!data) throw missing()
    if (data.status === 'pending')
      throw new AppError(409, 'INVITE_PENDING', 'An invitation is already pending for this email')
    if (data.status === 'existing')
      throw new AppError(409, 'ALREADY_MEMBER', 'This email already belongs to a member')
    const delivery =
      input.data.delivery === 'link'
        ? { delivery: 'link' as const }
        : mailer
          ? await mailer(input.data.email, data.token, input.data.locale)
          : { delivery: 'unconfigured' as const }
    res.status(201).json({ data: { token: data.token, expiresAt: data.expiresAt, ...delivery } })
  })
  routes.post('/member-invites/accept', async (req, res) => {
    const identity = await verify(req.get('Authorization'))
    const recipient = email.safeParse(identity.user.email)
    if (
      !recipient.success ||
      !z.iso.datetime({ offset: true }).safeParse(identity.user.email_confirmed_at).success
    )
      throw new AppError(403, 'FORBIDDEN', 'A verified recipient email is required')
    const input = acceptInput.safeParse(req.body)
    if (!input.success) throw new AppError(422, 'VALIDATION_FAILED', 'Invalid invitation')
    const profile = await queryProfile(
      profiles &&
        (async () => {
          const existing = await profiles.find(identity)
          return existing ?? profiles.bootstrap(identity, initialProfile(identity.user))
        }),
    )
    if (!profile) throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Account profile unavailable')
    if (profile.status !== 'active') throw new AppError(403, 'FORBIDDEN', 'Account is disabled')
    const result = await queryProfile(
      invites && (() => invites.accept(profile._id, recipient.data, input.data.token)),
      inviteUnavailable,
    )
    if (result.status === 'forbidden')
      throw new AppError(403, 'FORBIDDEN', 'Sign in with the invited email')
    if (result.status === 'expired')
      throw new AppError(410, 'INVITE_EXPIRED', 'Invitation is unavailable')
    if (result.status === 'quota') throw new AppError(409, 'QUOTA_EXCEEDED', 'Member limit reached')
    if (result.status === 'existing')
      throw new AppError(409, 'VERSION_CONFLICT', 'Membership already exists')
    res.json({ data: { tenantId: result.tenantId } })
  })
  return routes
}
