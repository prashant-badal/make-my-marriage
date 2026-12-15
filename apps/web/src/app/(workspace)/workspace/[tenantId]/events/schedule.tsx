'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import type en from '../../../../../../messages/en.json'
import { ceremony, type WeddingEvent, type WeddingSchedule } from '../../../../../auth/events'
import type { AuthLocale } from '../../../../../auth/routes'
import inviteStyles from '../../../invite.module.css'
import { saveEvent } from './actions'
import styles from './events.module.css'

type Labels = typeof en.events
type Group = WeddingEvent['group']
type Editor = { event: WeddingEvent } | { key: string }

export function Schedule({
  schedule,
  tenantId,
  locale,
  labels,
}: {
  schedule: WeddingSchedule
  tenantId: string
  locale: AuthLocale
  labels: Labels
}) {
  const [filter, setFilter] = useState<Group | 'all'>('all')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [notice, setNotice] = useState(false)
  const add = () => setEditor({ key: crypto.randomUUID() })
  const dates = new Map<string, WeddingEvent[]>()
  for (const event of schedule.events) {
    if (filter !== 'all' && event.group !== filter) continue
    const day = dates.get(event.date)
    if (day) day.push(event)
    else dates.set(event.date, [event])
  }
  const formatDay = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'full',
    timeZone: 'UTC',
  })
  const formatTime = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    timeStyle: 'short',
    timeZone: schedule.timezone,
  })
  const canAdd = schedule.canManage && schedule.groups.length > 0
  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>{labels.title}</h1>
          <p>{labels.intro}</p>
        </div>
        {canAdd && schedule.events.length > 0 && (
          <button type="button" className={styles.primary} onClick={add}>
            + {labels.add}
          </button>
        )}
      </div>
      {!schedule.canManage && <p className={styles.readOnly}>{labels.readOnly}</p>}
      <div role="status" className={notice ? styles.notice : undefined}>
        {notice ? labels.saved : ''}
      </div>
      {schedule.events.length > 0 ? (
        <>
          <div className={styles.toolbar}>
            <div className={styles.filters} role="group" aria-label={labels.group}>
              {(['all', ...schedule.groups] as const).map((group) => (
                <button
                  key={group}
                  type="button"
                  aria-pressed={filter === group}
                  onClick={() => setFilter(group)}
                >
                  {labels[group]}
                </button>
              ))}
            </div>
            <small>
              {labels.timezone} · {schedule.timezone}
            </small>
          </div>
          {dates.size ? (
            <div className={styles.schedule} aria-label={labels.schedule}>
              {[...dates].map(([date, events]) => (
                <section key={date} className={styles.day} aria-labelledby={'day-' + date}>
                  <h2 id={'day-' + date}>
                    <time dateTime={date}>{formatDay.format(new Date(date + 'T00:00:00Z'))}</time>
                  </h2>
                  <ul>
                    {events.map((event) => (
                      <li key={event.id} className={styles.event}>
                        <time className={styles.time} dateTime={event.startAt}>
                          {formatTime.format(new Date(event.startAt))}
                        </time>
                        <h3>{event.name}</h3>
                        <p className={styles.venue}>{event.venue}</p>
                        <span className={styles.badge} data-group={event.group}>
                          {labels[event.group]}
                        </span>
                        {schedule.canManage && (
                          <button
                            type="button"
                            className={styles.secondary}
                            onClick={() => setEditor({ event })}
                          >
                            {labels.edit}
                            <span className="sr-only"> {event.name}</span>
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <h2>{labels.filterEmpty}</h2>
              <button type="button" className={styles.secondary} onClick={() => setFilter('all')}>
                {labels.clear}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className={styles.empty}>
          <span className={styles.seal} aria-hidden="true">
            <span className={styles.calendarIcon} />
          </span>
          <h2>{schedule.canManage ? labels.ownerEmpty : labels.memberEmpty}</h2>
          <p>{schedule.canManage ? labels.ownerHelp : labels.memberHelp}</p>
          {canAdd && (
            <button type="button" className={styles.primary} onClick={add}>
              + {labels.add}
            </button>
          )}
        </div>
      )}
      {editor && (
        <EventEditor
          editor={editor}
          tenantId={tenantId}
          labels={labels}
          groups={schedule.groups}
          timezone={schedule.timezone}
          close={() => setEditor(null)}
          saved={() => {
            setNotice(true)
            setFilter('all')
          }}
        />
      )}
    </>
  )
}

function EventEditor({
  editor,
  tenantId,
  labels,
  groups,
  timezone,
  close,
  saved,
}: {
  editor: Editor
  tenantId: string
  labels: Labels
  groups: Group[]
  timezone: string
  close: () => void
  saved: () => void
}) {
  const event = 'event' in editor ? editor.event : undefined
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<'template' | 'custom'>('template')
  const [template, setTemplate] = useState(event?.templateKey ?? '')
  const [name, setName] = useState(event?.name ?? '')
  const [date, setDate] = useState(event?.date ?? '')
  const [time, setTime] = useState(event?.time ?? '')
  const [venue, setVenue] = useState(event?.venue ?? '')
  const [group, setGroup] = useState<Group | ''>(event?.group ?? '')
  const [dateMissing, setDateMissing] = useState(false)
  const [result, action, busy] = useActionState(
    async (_: Awaited<ReturnType<typeof saveEvent>> | null, form: FormData) => {
      const target =
        'event' in editor
          ? { eventId: editor.event.id, version: editor.event.version }
          : { key: editor.key }
      const result = await saveEvent(tenantId, target, form)
      if (result === 'saved') {
        saved()
        dialog.current?.close()
      }
      return result
    },
    null,
  )
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={`${inviteStyles.dialog} ${styles.dialog}`}
      aria-labelledby="event-editor-title"
      onClose={close}
      onCancel={(e) => {
        if (busy) e.preventDefault()
      }}
    >
      <div className={styles.dialogHeading}>
        <h2 id="event-editor-title">{event ? labels.editTitle : labels.addTitle}</h2>
        <button
          type="button"
          disabled={busy}
          aria-label={labels.close}
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
      </div>
      <form action={action} aria-busy={busy} className={styles.form}>
        {!event && (
          <fieldset>
            <legend>{labels.method}</legend>
            <div className={styles.choices}>
              <label>
                <input
                  type="radio"
                  checked={mode === 'template'}
                  onChange={() => setMode('template')}
                  name="method"
                />
                {labels.template}
              </label>
              <label>
                <input
                  type="radio"
                  checked={mode === 'custom'}
                  onChange={() => {
                    setMode('custom')
                    setTemplate('')
                  }}
                  name="method"
                />
                {labels.custom}
              </label>
            </div>
          </fieldset>
        )}
        {!event && mode === 'template' && (
          <label>
            {labels.chooseTemplate}
            <select
              value={template}
              required
              onChange={(e) => {
                const picked = ceremony.safeParse(e.target.value)
                if (picked.success) {
                  setTemplate(picked.data)
                  setName(labels[picked.data])
                } else setTemplate('')
              }}
            >
              <option value="">{labels.chooseTemplate}</option>
              {ceremony.options.map((key) => (
                <option key={key} value={key}>
                  {labels[key]}
                </option>
              ))}
            </select>
          </label>
        )}
        {template && <input type="hidden" name="templateKey" value={template} />}
        <label>
          {labels.name}
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={160}
          />
        </label>
        <div className={styles.dateTime}>
          <div>
            <label>
              {labels.date}
              <input
                type="date"
                name="date"
                value={date}
                required
                aria-invalid={dateMissing}
                aria-describedby={dateMissing ? 'event-date-error' : undefined}
                onChange={(e) => {
                  setDate(e.target.value)
                  setDateMissing(false)
                }}
                onInvalid={(e) => {
                  if (!date) {
                    e.preventDefault()
                    setDateMissing(true)
                    e.currentTarget.focus()
                  }
                }}
              />
            </label>
            {dateMissing && (
              <span id="event-date-error" className={styles.error}>
                {labels.missingDate}
              </span>
            )}
          </div>
          <label>
            {labels.time}
            <input
              type="time"
              name="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
            />
          </label>
        </div>
        <small>
          {labels.timezone} · {timezone}
        </small>
        <label>
          {labels.venue}
          <input
            name="venue"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            maxLength={160}
            required
          />
        </label>
        <fieldset>
          <legend>{labels.group}</legend>
          <div className={styles.choices}>
            {groups.map((key) => (
              <label key={key}>
                <input
                  type="radio"
                  name="group"
                  value={key}
                  required
                  checked={key === group}
                  onChange={() => setGroup(key)}
                />
                {labels[key]}
              </label>
            ))}
          </div>
        </fieldset>
        {result && result !== 'saved' && (
          <p className={styles.error} role="alert">
            {labels[result]}
          </p>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondary}
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            {labels.cancel}
          </button>
          <button type="submit" className={styles.primary} disabled={busy || result === 'stale'}>
            {busy ? labels.saving : event ? labels.saveChanges : labels.save}
          </button>
        </div>
      </form>
    </dialog>
  )
}
