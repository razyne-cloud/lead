import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Users } from 'lucide-react'
import { toast } from 'sonner'
import { StageBadge } from '@/components/stage-badge'
import { buttonVariants } from '@/components/ui/button'
import { api, type CompanyListItem } from '@/lib/api'
import { formatDate, isOverdue } from '@/lib/pipeline'
import { cn } from '@/lib/utils'

export default function Companies() {
  const [rows, setRows] = useState<CompanyListItem[] | null>(null)

  useEffect(() => {
    api
      .companies()
      .then(setRows)
      .catch((e: Error) => {
        toast.error(e.message)
        setRows([])
      })
  }, [])

  if (!rows) return <p className="text-muted-foreground">Chargement…</p>

  if (rows.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Aucune entreprise</h1>
        <p className="mt-2 text-muted-foreground">
          Crée l’entreprise, ajoute ses contacts, puis écris le premier email.
        </p>
        <Link to="/companies/new" className={cn(buttonVariants({ size: 'lg' }), 'mt-6')}>
          Créer une entreprise
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Entreprises</h1>
      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              to={`/companies/${row.id}`}
              className="flex items-center gap-3 rounded-xl border border-[#d8d5cd] bg-[#fbfbfa] p-4 transition-colors hover:border-[#17a74a]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium">{row.name}</span>
                  <StageBadge stage={row.stage} />
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {(row.industry || row.country) && (
                    <span>{[row.industry, row.country].filter(Boolean).join(' · ')}</span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" /> {row.contact_count}
                  </span>
                  {row.next_follow_up_date && (
                    <span
                      className={cn(isOverdue(row.next_follow_up_date) && 'font-medium text-red-700')}
                    >
                      Relance {formatDate(row.next_follow_up_date)}
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight className="size-5 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
