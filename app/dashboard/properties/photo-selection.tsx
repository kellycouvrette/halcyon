'use client'

import { useEffect, useRef, useState } from 'react'

type SelectedPhoto = { file: File; preview: string }
const MAX_PHOTOS = 5
const MAX_PHOTO_SIZE = 10 * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function PhotoSelection() {
  const inputRef = useRef<HTMLInputElement>(null)
  const previewsRef = useRef<string[]>([])
  const [photos, setPhotos] = useState<SelectedPhoto[]>([])
  const [coverIndex, setCoverIndex] = useState(0)
  const [message, setMessage] = useState('')

  useEffect(() => () => previewsRef.current.forEach((url) => URL.revokeObjectURL(url)), [])

  function syncInputFiles(files: File[]) {
    if (!inputRef.current) return
    const transfer = new DataTransfer()
    files.forEach((file) => transfer.items.add(file))
    inputRef.current.files = transfer.files
  }

  function selectFiles(event: React.ChangeEvent<HTMLInputElement>) {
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
    setCoverIndex((index) => nextPhotos.length ? Math.min(index, nextPhotos.length - 1) : 0)
    setMessage(invalidCount ? 'Some files were skipped. Choose JPEG, PNG, or WebP images up to 10 MB each.' : incoming.length + photos.length > MAX_PHOTOS ? `You can select up to ${MAX_PHOTOS} photos.` : '')
  }

  function removePhoto(index: number) {
    const removed = photos[index]
    URL.revokeObjectURL(removed.preview)
    previewsRef.current = previewsRef.current.filter((url) => url !== removed.preview)
    const nextPhotos = photos.filter((_, photoIndex) => photoIndex !== index)
    setPhotos(nextPhotos)
    syncInputFiles(nextPhotos.map((photo) => photo.file))
    setCoverIndex((current) => {
      if (nextPhotos.length === 0) return 0
      if (current === index) return 0
      return current > index ? current - 1 : current
    })
  }

  return (
    <section className="property-photo-selection" aria-labelledby="property-photo-heading">
      <div className="property-photo-selection-heading">
        <div>
          <h2 id="property-photo-heading">Property photos</h2>
          <p>Choose photos now, or add them later. JPEG, PNG, or WebP up to 10 MB each; up to {MAX_PHOTOS} photos.</p>
        </div>
        <label className="property-photo-choose">
          Select photos
          <input ref={inputRef} type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple onChange={selectFiles} />
        </label>
      </div>
      {message && <p className="property-photo-selection-message" role="status">{message}</p>}
      {photos.length > 0 ? (
        <>
          <div className="property-photo-grid">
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
          <p className="property-photo-selection-note">{photos.length} {photos.length === 1 ? 'photo' : 'photos'} selected. The cover photo is marked above.</p>
        </>
      ) : <p className="property-photo-empty">No photos selected yet.</p>}
    </section>
  )
}
