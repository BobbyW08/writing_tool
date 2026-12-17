'use client'

import { useEffect } from 'react'
import { saveSheetAnswerAction } from '@/lib/world/actions'
import { SheetEditor } from '@/components/sheet-editor'
import { PLOT_TEMPLATES, PLOT_TEMPLATE_KEY, plotSections, plotTemplateById } from '@/lib/sheets/templates'

type CodeMap = Record<string, { name: string; collection: string } | null>

// Every story's plot outline uses one fixed structure (three acts) -- no structure picker. A
// story written before this change keeps whatever structure it already had stored.
const DEFAULT_PLOT_TEMPLATE_ID = PLOT_TEMPLATES[0].id

export function PlotOutline({
  docId,
  templateId,
  answers,
  codeMap,
}: {
  docId: number
  templateId: string | null
  answers: Record<string, string>
  codeMap: CodeMap
}) {
  const template = plotTemplateById(templateId) ?? plotTemplateById(DEFAULT_PLOT_TEMPLATE_ID)!

  useEffect(() => {
    if (!templateId) {
      saveSheetAnswerAction('stories', docId, PLOT_TEMPLATE_KEY, 'Plot outline structure', DEFAULT_PLOT_TEMPLATE_ID)
    }
  }, [templateId, docId])

  return (
    <SheetEditor
      key={template.id}
      collection="stories"
      docId={docId}
      sections={plotSections(template)}
      answers={answers}
      codeMap={codeMap}
      openFirst
      credit={template.credit}
    />
  )
}
