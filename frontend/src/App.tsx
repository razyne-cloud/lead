import { Link, Route, Routes } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import Companies from '@/pages/Companies'
import CompanyDetail from '@/pages/CompanyDetail'
import Compose from '@/pages/Compose'
import NewCompany from '@/pages/NewCompany'

export default function App() {
  return (
    <div className="min-h-dvh bg-[#f3f2ee] text-[#2b2b2b]">
      <header className="sticky top-0 z-20 border-b border-[#d8d5cd] bg-[#f3f2ee]/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-3">
            <img src="/logo.svg" alt="RAZYNE" className="h-6 w-auto" />
            <span className="hidden text-xs font-semibold tracking-[0.14em] text-[#0d6a34] uppercase sm:inline">
              Leads
            </span>
          </Link>
          <Link to="/companies/new" className={buttonVariants({ size: 'lg' })}>
            <Plus /> Entreprise
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-5 pb-16">
        <Routes>
          <Route path="/" element={<Companies />} />
          <Route path="/companies/new" element={<NewCompany />} />
          <Route path="/companies/:id" element={<CompanyDetail />} />
          <Route path="/contacts/:id/compose" element={<Compose />} />
        </Routes>
      </main>
    </div>
  )
}
