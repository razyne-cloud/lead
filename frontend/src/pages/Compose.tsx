import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, Send } from 'lucide-react'
import { toast } from 'sonner'
import { TextField } from '@/components/fields'
import { StageBadge } from '@/components/stage-badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api, type ContactDetail } from '@/lib/api'
import {
  BANNER_URL,
  DEFAULT_FOOTER,
  emailDocument,
  plainLetter,
  renderLetter,
  type LetterInput,
} from '@/lib/letter'
import { formatDate, stageLabel } from '@/lib/pipeline'

type Draft = LetterInput & { subject: string }

export default function Compose() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const draftKey = `razyne-draft-${id}`
  const [info, setInfo] = useState<ContactDetail | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const letterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api
      .contact(id)
      .then((data) => {
        setInfo(data)
        const firstName = data.contact.full_name.trim().split(/\s+/)[0]
        let saved: Draft | null = null
        try {
          saved = JSON.parse(localStorage.getItem(draftKey) ?? 'null')
        } catch {
          saved = null
        }
        setDraft(
          saved ?? { subject: '', entete: `Hi ${firstName},`, body: '', footer: DEFAULT_FOOTER },
        )
      })
      .catch((e: Error) => toast.error(e.message))
  }, [id, draftKey])

  useEffect(() => {
    if (draft) localStorage.setItem(draftKey, JSON.stringify(draft))
  }, [draft, draftKey])

  const preview = useMemo(() => (draft ? renderLetter(draft, '/banner.png') : ''), [draft])

  if (!info || !draft) return <p className="text-muted-foreground">Chargement…</p>

  const { contact, company, follow, emails_sent, smtp_ready } = info
  const set = (key: keyof Draft) => (value: string) => setDraft({ ...draft, [key]: value })

  async function copy() {
    const html = renderLetter(draft!, BANNER_URL)
    const text = plainLetter(draft!)
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' }),
        }),
      ])
      toast.success('Lettre copiée. Colle-la dans ton email.')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(letterRef.current!)
      const selection = window.getSelection()!
      selection.removeAllRanges()
      selection.addRange(range)
      toast('La lettre est sélectionnée. Fais Ctrl+C.')
    }
  }

  async function send(markOnly: boolean) {
    if (!draft!.subject.trim()) {
      toast.error('Ajoute un objet avant d’envoyer.')
      return
    }
    if (!draft!.body.trim()) {
      toast.error('Le corps de l’email est vide.')
      return
    }
    setBusy(true)
    try {
      const result = await api.send(id, {
        subject: draft!.subject,
        html: emailDocument(renderLetter(draft!, BANNER_URL)),
        text: plainLetter(draft!),
        mark_only: markOnly,
      })
      localStorage.removeItem(draftKey)
      const next = result.follow.next_follow_up_date
      toast.success(
        `${result.delivered ? 'Envoyé' : 'Marqué comme envoyé'} · ${stageLabel(result.follow.stage)}` +
          (next ? ` · relance le ${formatDate(next)}` : ''),
      )
      navigate(`/companies/${company.id}`)
    } catch (err) {
      toast.error((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4">
      <Link
        to={`/companies/${company.id}`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {company.name}
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {emails_sent > 0 ? 'Relance' : 'Premier email'} à {contact.full_name}
        </h1>
        <StageBadge stage={follow.stage} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="grid gap-4">
          <TextField id="to" label="À" value={contact.email ?? ''} readOnly className="h-10 bg-muted" />
          <TextField
            id="subject"
            label="Objet"
            value={draft.subject}
            onChange={(e) => set('subject')(e.target.value)}
          />
          <TextField
            id="entete"
            label="Entête"
            value={draft.entete}
            onChange={(e) => set('entete')(e.target.value)}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="body">L’email</Label>
            <Textarea
              id="body"
              className="min-h-64 bg-white"
              spellCheck
              value={draft.body}
              onChange={(e) => set('body')(e.target.value)}
            />
            <p className="text-sm text-muted-foreground">
              Une ligne vide commence un paragraphe. Une ligne qui commence par 1. devient un point
              vert. Les *mots entre astérisques* passent en gras.
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="footer">Signature</Label>
            <Textarea
              id="footer"
              className="min-h-24 bg-white"
              value={draft.footer}
              onChange={(e) => set('footer')(e.target.value)}
            />
          </div>

          <div className="sticky bottom-0 -mx-4 grid gap-2 border-t border-[#d8d5cd] bg-[#f3f2ee] px-4 py-3 sm:static sm:mx-0 sm:flex sm:flex-wrap sm:border-0 sm:p-0">
            {smtp_ready && (
              <Button size="lg" className="h-11" disabled={busy} onClick={() => send(false)}>
                <Send /> Envoyer
              </Button>
            )}
            <Button size="lg" variant="outline" className="h-11" onClick={copy}>
              <Copy /> Copier la lettre
            </Button>
            <Button
              size="lg"
              variant={smtp_ready ? 'ghost' : 'default'}
              className="h-11"
              disabled={busy}
              onClick={() => send(true)}
            >
              Marquer comme envoyé
            </Button>
          </div>
          {!smtp_ready && (
            <p className="text-sm text-muted-foreground">
              SMTP n’est pas configuré sur le serveur. Copie la lettre, envoie-la depuis ta boîte,
              puis marque-la comme envoyée : le pipeline se met à jour.
            </p>
          )}
        </div>

        <div className="lg:sticky lg:top-20">
          <div
            ref={letterRef}
            className="overflow-hidden rounded-lg"
            dangerouslySetInnerHTML={{ __html: preview }}
          />
        </div>
      </div>
    </div>
  )
}
