import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type TextFieldProps = ComponentProps<typeof Input> & { id: string; label: string }

export function TextField({ id, label, className, ...props }: TextFieldProps) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} className={className ?? 'h-10 bg-white'} {...props} />
    </div>
  )
}

type Option = string | { value: string; label: string }

type SelectFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly Option[]
  placeholder?: string
}

export function SelectField({ id, label, value, onChange, options, placeholder }: SelectFieldProps) {
  const items = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        items={items}
        value={value || null}
        onValueChange={(v) => onChange((v as string | null) ?? '')}
      >
        <SelectTrigger id={id} className="h-10 w-full bg-white">
          <SelectValue placeholder={placeholder ?? 'Choisir'} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
