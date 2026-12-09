import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { SelectField, TextField } from '@/components/fields'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api, type NewCompany as NewCompanyInput } from '@/lib/api'
import { COMPANY_SIZES, LEAD_SOURCES } from '@/lib/pipeline'

const EMPTY: NewCompanyInput = {
  name: '',
  industry: '',
  country: '',
  website: '',
  phone: '',
  company_size: '',
  lead_source: '',
}

export default function NewCompany() {
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const set = (key: keyof NewCompanyInput) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const { id } = await api.createCompany(form)
      toast.success('Entreprise créée. Ajoute maintenant ses contacts.')
      navigate(`/companies/${id}`)
    } catch (err) {
      toast.error((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <CardTitle className="text-xl">Nouvelle entreprise</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          <TextField
            id="name"
            label="Entreprise *"
            required
            autoFocus
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="industry"
              label="Industrie"
              value={form.industry ?? ''}
              onChange={(e) => set('industry')(e.target.value)}
            />
            <TextField
              id="country"
              label="Pays"
              value={form.country ?? ''}
              onChange={(e) => set('country')(e.target.value)}
            />
            <TextField
              id="website"
              label="Site web"
              inputMode="url"
              placeholder="example.com"
              value={form.website ?? ''}
              onChange={(e) => set('website')(e.target.value)}
            />
            <TextField
              id="phone"
              label="Téléphone"
              type="tel"
              value={form.phone ?? ''}
              onChange={(e) => set('phone')(e.target.value)}
            />
            <SelectField
              id="company_size"
              label="Taille"
              value={form.company_size ?? ''}
              onChange={set('company_size')}
              options={COMPANY_SIZES}
            />
            <SelectField
              id="lead_source"
              label="Source du lead"
              value={form.lead_source ?? ''}
              onChange={set('lead_source')}
              options={LEAD_SOURCES}
            />
          </div>
          <Button type="submit" size="lg" className="h-11" disabled={saving}>
            {saving ? 'Création…' : 'Créer et ajouter les contacts'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
