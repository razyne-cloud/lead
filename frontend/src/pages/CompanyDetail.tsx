import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, Globe, Mail, Phone } from 'lucide-react'
import { toast } from 'sonner'
import { SelectField, TextField } from '@/components/fields'
import { StageBadge } from '@/components/stage-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api, type CompanyDetail as Detail, type NewContact } from '@/lib/api'
import { STAGES, formatDate, isOverdue, type Stage } from '@/lib/pipeline'
import { cn } from '@/lib/utils'

const EMPTY_CONTACT: NewContact = { full_name: '', email: '', job_title: '', phone: '' }

export default function CompanyDetail() {
  const id = Number(useParams().id)
  const [data, setData] = useState<Detail | null>(null)
  const [contact, setContact] = useState(EMPTY_CONTACT)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    api.company(id).then(setData).catch((e: Error) => toast.error(e.message))
  }, [id])

  useEffect(load, [load])

  async function addContact(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.addContact(id, contact)
      setContact(EMPTY_CONTACT)
      load()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function changeStage(stage: string) {
    try {
      const follow = await api.setStage(id, stage as Stage)
      setData((d) => (d ? { ...d, follow } : d))
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  if (!data) return <p className="text-muted-foreground">Chargement…</p>

  const { company, follow, contacts, emails } = data
  const website = company.website?.replace(/^https?:\/\//, '')

  return (
    <div className="grid gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
          <StageBadge stage={follow.stage} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {[company.industry, company.country, company.company_size, company.lead_source]
            .filter(Boolean)
            .join(' · ')}
          {website && (
            <a
              href={`https://${website}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#0d6a34] hover:underline"
            >
              <Globe className="size-3.5" /> {website}
            </a>
          )}
          {company.phone && (
            <a href={`tel:${company.phone}`} className="inline-flex items-center gap-1">
              <Phone className="size-3.5" /> {company.phone}
            </a>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Contacts</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {contacts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun contact. Ajoute la personne à qui tu vas écrire.
              </p>
            ) : (
              <ul className="grid gap-2">
                {contacts.map((c) => {
                  const body = (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{c.full_name}</div>
                        <div className="truncate text-sm text-muted-foreground">
                          {[c.job_title, c.email ?? 'pas d’email'].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      {c.email ? (
                        <span className="inline-flex items-center gap-1 text-sm font-medium text-[#0d6a34]">
                          <Mail className="size-4" /> Écrire <ChevronRight className="size-4" />
                        </span>
                      ) : null}
                    </>
                  )
                  return (
                    <li key={c.id}>
                      {c.email ? (
                        <Link
                          to={`/contacts/${c.id}/compose`}
                          className="flex items-center gap-3 rounded-lg border border-[#d8d5cd] bg-white p-3 transition-colors hover:border-[#17a74a]"
                        >
                          {body}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 rounded-lg border border-dashed border-[#d8d5cd] p-3 opacity-70">
                          {body}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}

            <form onSubmit={addContact} className="grid gap-3 rounded-lg bg-[#f3f2ee] p-3">
              <p className="text-sm font-medium">Ajouter un contact</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  id="full_name"
                  label="Nom et prénom *"
                  required
                  value={contact.full_name}
                  onChange={(e) => setContact({ ...contact, full_name: e.target.value })}
                />
                <TextField
                  id="email"
                  label="Email"
                  type="email"
                  value={contact.email ?? ''}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                />
                <TextField
                  id="job_title"
                  label="Poste"
                  value={contact.job_title ?? ''}
                  onChange={(e) => setContact({ ...contact, job_title: e.target.value })}
                />
                <TextField
                  id="contact_phone"
                  label="Téléphone"
                  type="tel"
                  value={contact.phone ?? ''}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                />
              </div>
              <Button type="submit" size="lg" className="h-10" disabled={saving}>
                {saving ? 'Ajout…' : 'Ajouter le contact'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Suivi</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <SelectField
                id="stage"
                label="Pipeline"
                value={follow.stage}
                onChange={changeStage}
                options={STAGES}
              />
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-muted-foreground">1er contact</dt>
                  <dd className="font-medium">{formatDate(follow.first_contact_date)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Dernier</dt>
                  <dd className="font-medium">{formatDate(follow.last_contact_date)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Relance</dt>
                  <dd
                    className={cn(
                      'font-medium',
                      isOverdue(follow.next_follow_up_date) && 'text-red-700',
                    )}
                  >
                    {formatDate(follow.next_follow_up_date)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Emails envoyés</CardTitle>
            </CardHeader>
            <CardContent>
              {emails.length === 0 ? (
                <p className="text-sm text-muted-foreground">Rien encore.</p>
              ) : (
                <ul className="grid gap-3">
                  {emails.map((m) => (
                    <li key={m.id} className="text-sm">
                      <div className="font-medium">{m.subject}</div>
                      <div className="text-muted-foreground">
                        {formatDate(m.sent_at)} · {m.contact_name} ·{' '}
                        {m.kind === 'first' ? 'Premier envoi' : 'Relance'}
                        {!m.delivered && ' · envoyé à la main'}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
