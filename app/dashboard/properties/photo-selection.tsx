'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import type { ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { removePropertyPhotoById } from './photo-actions'

type SelectedPhoto = { file: File; preview: string }
export type SavedPhoto = { id: string; filename: string; altText: string; isCover: boolean; url: string | null }
const MAX_PHOTOS = 5
const MAX_PHOTO_SIZE = 10 * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function PhotoSelection({ savedPhotos: initialSavedPhotos = [], propertyId }: { savedPhotos?: SavedPhoto[]; propertyId?: string }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const previewsRef = useRef<string[]>([])
  const [photos, setPhotos] = useState<SelectedPhoto[]>([])
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([])
  const [coverIndex, setCoverIndex] = useState(() => initialSavedPhotos.some((photo) => photo.isCover) ? -1 : 0)
  const [message, setMessage] = useState('')
  const [removingPhoto, setRemovingPhoto] = useState<string | null>(null)
  const [isRemoving, startRemove] = useTransition()
  const savedPhotos = initialSavedPhotos.filter((photo) => !removedPhotoIds.includes(photo.id))

  useEffect(() => () => previewsRef.current.forEach((url) => URL.revokeObjectURL(url)), [])

  function syncInputFiles(files: File[]) {
    if (!inputRef.current) return
    const transfer = new DataTransfer()
    files.forEach((file) => transfer.items.add(file))
    inputRef.current.files = transfer.files
  }

  function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.currentTarget.files ?? [])
    const valid = incoming.filter((file) => ALLOWED_TYPES.has(file.type) && file.size > 0 && file.size <= MAX_PHOTO_SIZE)
    const invalidCount = incoming.length - valid.length
    const nextFiles = [...photos.map((photo) => photo.file), ...valid].slice(0, MAX_PHOTOS)
    const additions = nextFiles.slice(photos.length)
    const nextPhotos = [...photos, ...additions.map((file) => {
      const preview = URL.createObjectURL(file)
      previewsRef.current.push(preview)
      return { file, preview }
    })]

    setPhotos(nextPhotos)
    syncInputFiles(nextFiles)
    setCoverIndex((index) => index < 0 ? -1 : nextPhotos.length ? Math.min(index, nextPhotos.length - 1) : 0)
    setMessage(
      invalidCount
        ? 'Some files were skipped. Choose JPEG, PNG, or WebP images up to 10 MB each.'
        : incoming.length + photos.length > MAX_PHOTOS
          ? `You can select up to ${MAX_PHOTOS} photos.`
          : '',
    )
  }

  function removePhoto(index: number) {
    const removed = photos[index]
    URL.revokeObjectURL(removed.preview)
    previewsRef.current = previewsRef.current.filter((url) => url !== removed.preview)
    const nextPhotos = photos.filter((_, photoIndex) => photoIndex !== index)
    setPhotos(nextPhotos)
    syncInputFiles(nextPhotos.map((photo) => photo.file))
    setCoverIndex((current) => {
      if (current < 0) return current
      if (nextPhotos.length === 0) return 0
      if (current === index) return 0
      return current > index ? current - 1 : current
    })
  }

  function removeSavedPhoto(photo: SavedPhoto) {
    if (!propertyId) return
    setMessage('')
    setRemovingPhoto(photo.id)
    startRemove(async () => {
      try {
        const result = await removePropertyPhotoById(propertyId, photo.id)
        if ('error' in result) {
          setMessage(result.error)
        } else {
          setRemovedPhotoIds((current) => [...current, photo.id])
          if (photo.isCover && savedPhotos.length === 1 && photos.length > 0) setCoverIndex(0)
          router.refresh()
        }
      } catch {
        setMessage('Could not remove this photo. Please try again.')
      } finally {
        setRemovingPhoto(null)
      }
    })
  }

  return (
    <section className="property-photo-selection" aria-labelledby="property-photo-heading">
      <div className="property-photo-selection-heading">
        <div>
          <h2 id="property-photo-heading">Property photos</h2>
          <p>Saved photos appear here. Add JPEG, PNG, or WebP images up to 10 MB each; select up to {MAX_PHOTOS} at a time.</p>
        </div>
        <label className="property-photo-choose">
          Select photos
          <input ref={inputRef} type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple onChange={selectFiles} />
        </label>
      </div>
      {message && <p className="property-photo-selection-message" role="status">{message}</p>}
      {savedPhotos.length > 0 || photos.length > 0 ? (
        <>
          <div className="property-photo-grid">
            {savedPhotos.map((photo) => (
              <article className="property-selected-photo" key={`saved-${photo.id}`}>
                {photo.url
                  ? <img src={photo.url} alt={photo.altText || photo.filename} />
                  : <div className="property-photo-preview-unavailable" role="img" aria-label={`Preview unavailable for ${photo.filename}`}>Preview unavailable</div>}
                <div className="property-selected-photo-info">
                  <span title={photo.filename}>{photo.filename}</span>
                  <div className="property-selected-photo-actions">
                    {photo.isCover ? <span className="property-saved-cover-label">Cover photo</span> : <span />}
                    {propertyId && <button type="button" disabled={isRemoving} onClick={() => removeSavedPhoto(photo)} aria-label={`Remove ${photo.filename}`}>
                      {isRemoving && removingPhoto === photo.id ? 'Removing…' : 'Remove'}
                    </button>}
                  </div>
                </div>
              </article>
            ))}
            {photos.map((photo, index) => (
              <article className="property-selected-photo" key={`${photo.file.name}-${photo.file.lastModified}-${index}`}>
                <img src={photo.preview} alt={`Preview of ${photo.file.name}`} />
                <div className="property-selected-photo-info">
                  <span title={photo.file.name}>{photo.file.name}</span>
                  <div className="property-selected-photo-actions">
                    <label className="property-cover-choice">
                      <input type="radio" name="cover_photo_index" value={index} checked={coverIndex === index} onChange={() => setCoverIndex(index)} />
                      Cover photo
                    </label>
                    <button type="button" onClick={() => removePhoto(index)} aria-label={`Remove ${photo.file.name}`}>Remove</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <p className="property-photo-selection-note">{savedPhotos.length} saved · {photos.length} new selected. Save property to upload new photos.</p>
        </>
      ) : <p className="property-photo-empty">No photos attached yet. Select photos to add them.</p>}
    </section>
  )
}
