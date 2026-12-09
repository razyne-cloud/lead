import type { Stage } from './pipeline'

export type Company = {
  id: number
  name: string
  industry: string | null
  country: string | null
  website: string | null
  phone: string | null
  company_size: string | null
  lead_source: string | null
  created_at: string
}

export type CompanyListItem = Company & {
  stage: Stage
  last_contact_date: string | null
  next_follow_up_date: string | null
  contact_count: number
}

export type Contact = {
  id: number
  company_id: number
  full_name: string
  email: string | null
  job_title: string | null
  phone: string | null
  created_at: string
}

export type Follow = {
  id: number
  company_id: number
  stage: Stage
  first_contact_date: string | null
  last_contact_date: string | null
  next_follow_up_date: string | null
  updated_at: string
}

export type EmailLog = {
  id: number
  contact_id: number
  contact_name: string
  to_email: string
  subject: string
  kind: 'first' | 'follow_up'
  delivered: boolean
  sent_at: string
}

export type CompanyDetail = {
  company: Company
  follow: Follow
  contacts: Contact[]
  emails: EmailLog[]
}

export type ContactDetail = {
  contact: Contact
  company: Company
  follow: Follow
  emails_sent: number
  smtp_ready: boolean
}

export type NewCompany = Omit<Company, 'id' | 'created_at'>
export type NewContact = Pick<Contact, 'full_name' | 'email' | 'job_title' | 'phone'>

export type SendResult = {
  follow: Follow
  kind: 'first' | 'follow_up'
  delivered: boolean
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error ?? `Erreur ${res.status}`)
  }
  return res.json()
}

export const api = {
  companies: () => request<CompanyListItem[]>('/companies'),
  company: (id: number) => request<CompanyDetail>(`/companies/${id}`),
  createCompany: (input: NewCompany) =>
    request<{ id: number }>('/companies', { method: 'POST', body: JSON.stringify(input) }),
  setStage: (id: number, stage: Stage) =>
    request<Follow>(`/companies/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ stage }) }),
  addContact: (companyId: number, input: NewContact) =>
    request<Contact>(`/companies/${companyId}/contacts`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  contact: (id: number) => request<ContactDetail>(`/contacts/${id}`),
  send: (
    contactId: number,
    input: { subject: string; html: string; text: string; mark_only: boolean },
  ) =>
    request<SendResult>(`/contacts/${contactId}/send`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
}
