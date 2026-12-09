export const STAGES = [
  { value: 'identified', label: 'Identified' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'replied', label: 'Replied' },
  { value: 'discovery_meeting', label: 'Discovery meeting' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'proposal_sent', label: 'Proposal sent' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
  { value: 'on_hold', label: 'On hold' },
] as const

export type Stage = (typeof STAGES)[number]['value']

export function stageLabel(stage: Stage) {
  return STAGES.find((s) => s.value === stage)?.label ?? stage
}

export function stageClass(stage: Stage) {
  switch (stage) {
    case 'won':
      return 'bg-[#17a74a] text-white'
    case 'lost':
      return 'bg-red-100 text-red-800'
    case 'on_hold':
      return 'bg-amber-100 text-amber-900'
    case 'identified':
      return 'bg-muted text-muted-foreground'
    default:
      return 'bg-[#e3f4e9] text-[#0d6a34]'
  }
}

export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+']

export const LEAD_SOURCES = ['Website', 'LinkedIn', 'Referral', 'Event', 'Outbound', 'Other']

export function today() {
  return new Date().toLocaleDateString('en-CA')
}

export function isOverdue(date: string | null) {
  return !!date && date < today()
}

export function formatDate(date: string | null) {
  if (!date) return '—'
  const [y, m, d] = date.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}
