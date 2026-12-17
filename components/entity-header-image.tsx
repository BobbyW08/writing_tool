'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { updateFieldAction } from '@/lib/world/actions'

interface ImageInfo {
  id: number
  url?: string
  alt?: string
  filename?: string
}

interface EntityHeaderImageProps {
  collection: string
  docId: number
  image?: ImageInfo | null
}

// The 72x72 header thumbnail (wireframe item 4). Replaces the image slot that used to sit at the
// top of the floating Infobox -- that's now just the quick facts card, and the image lives here
// in the header next to the name/code instead.
export function EntityHeaderImage({ collection, docId, image }: EntityHeaderImageProps) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [currentImage, setCurrentImage] = useState(image)
  const fileRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadError('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('alt', file.name.replace(/\.[^.]+$/, ''))
      formData.append('kind', 'portrait')

      const res = await fetch('/api/media', { method: 'POST', body: formData })
      if (!res.ok) {
        const err = await res.text()
        throw new Error(err || 'Upload failed')
      }
      const media = await res.json() as { id: number; url?: string; filename?: string; alt?: string }

      const result = await updateFieldAction(collection, docId, 'imageId', media.id)
      if (!result.ok) throw new Error(result.error ?? 'Failed to attach image')
      setCurrentImage({ id: media.id, url: media.url, alt: media.alt, filename: media.filename })
      router.refresh()
    } catch (err) {
      setUploadError(String(err))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function handleRemove() {
    const result = await updateFieldAction(collection, docId, 'imageId', null)
    if (result.ok) {
      setCurrentImage(null)
      router.refresh()
    }
  }

  return (
    <div className="shrink-0">
      <div className="group relative h-[72px] w-[72px]">
        {currentImage?.url ? (
          <img
            src={currentImage.url}
            alt={currentImage.alt ?? ''}
            className="h-[72px] w-[72px] rounded-md border object-cover"
          />
        ) : (
          <div className="flex h-[72px] w-[72px] items-center justify-center rounded-md border bg-muted text-[10px] text-muted-foreground">
            No image
          </div>
        )}
        <div className="absolute inset-0 hidden items-center justify-center gap-1 rounded-md bg-background/80 group-hover:flex">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="rounded bg-background px-1 py-0.5 text-[10px] shadow-sm hover:bg-accent disabled:opacity-50"
          >
            {uploading ? '...' : currentImage ? 'Replace' : 'Upload'}
          </button>
          {currentImage && (
            <button
              type="button"
              onClick={handleRemove}
              className="rounded bg-background px-1 py-0.5 text-[10px] shadow-sm hover:bg-destructive/80 hover:text-destructive-foreground"
            >
              ✕
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
      </div>
      {uploadError && <p className="w-[72px] text-[10px] text-destructive">{uploadError}</p>}
    </div>
  )
}
