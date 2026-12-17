import type { InfoboxFieldDef } from '@/lib/infobox'
import { JumpToTabButton } from '@/components/jump-to-tab-button'

interface InlineDetail {
  label: string
  value: string
}

interface InfoboxProps {
  fixedFields: { def: InfoboxFieldDef; value: unknown; isRelationship?: boolean }[]
  infoboxDetails: InlineDetail[]
}

// The quick facts card (wireframe item 4). The image moved to the 72x72 header thumbnail
// (EntityHeaderImage) -- this is now just the label/value grid.
export function Infobox({ fixedFields, infoboxDetails }: InfoboxProps) {
  if (fixedFields.length === 0 && infoboxDetails.length === 0) return null

  function displayValue(value: unknown): string {
    if (typeof value === 'object' && value !== null) {
      return (value as { name?: string; title?: string }).name ?? (value as { title?: string }).title ?? String(value)
    }
    return String(value)
  }

  return (
    <div className="rounded-md border bg-card">
      <table className="w-full text-sm">
        <tbody>
          {fixedFields.map(({ def, value, isRelationship }) => {
            const isEmpty = value == null || value === ''
            return (
              <tr key={def.field} className="border-t first:border-t-0">
                <td className="py-1.5 pl-3 pr-2 font-semibold text-muted-foreground">{def.label}</td>
                <td className="py-1.5 pr-3 text-right">
                  {isEmpty ? (
                    isRelationship ? (
                      <JumpToTabButton tabId="connections">
                        <span className="italic text-muted-foreground">Click to add</span>
                      </JumpToTabButton>
                    ) : (
                      <span className="italic text-muted-foreground">Click to add</span>
                    )
                  ) : isRelationship ? (
                    <JumpToTabButton tabId="connections">{displayValue(value)}</JumpToTabButton>
                  ) : (
                    displayValue(value)
                  )}
                </td>
              </tr>
            )
          })}
          {infoboxDetails.map((d, i) => (
            <tr key={i} className="border-t first:border-t-0">
              <td className="py-1.5 pl-3 pr-2 font-semibold text-muted-foreground">{d.label}</td>
              <td className="py-1.5 pr-3 text-right">{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
