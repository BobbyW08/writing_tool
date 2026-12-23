import { NextRequest, NextResponse } from 'next/server'
import { getFilteredGraph } from '@/lib/graph/queries'

// GET /api/graph?collections=&unkOnly=&yearFrom=&yearTo= — a whole or filtered graph.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const collections = sp.get('collections')?.split(',').filter(Boolean)
  const unkOnly = sp.get('unkOnly') === 'true'
  const yearFromRaw = sp.get('yearFrom')
  const yearToRaw = sp.get('yearTo')

  const graph = await getFilteredGraph({
    collections,
    unkOnly,
    yearFrom: yearFromRaw ? Number(yearFromRaw) : undefined,
    yearTo: yearToRaw ? Number(yearToRaw) : undefined,
  })

  return NextResponse.json(graph)
}
