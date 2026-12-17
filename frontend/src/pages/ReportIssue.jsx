import { CircleAlert, Crosshair, ImagePlus, Send, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import LazyIssueMap from '../components/map/LazyIssueMap'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import PageHeader from '../components/ui/PageHeader'
import { usePageTitle } from '../hooks/usePageTitle'
import { CATEGORIES, CATEGORY_LIST, DEFAULT_MAP_CENTER } from '../lib/constants'
import { complaintsService } from '../services/complaintsService'

const MAX_PHOTO_MB = 8
const MIN_DESCRIPTION = 10
const MAX_DESCRIPTION = 500

function FieldError({ id, children }) {
  if (!children) return null
  return (
    <p id={id} className="mt-2 flex items-center gap-1.5 text-sm text-rose-300">
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" /> {children}
    </p>
  )
}

function SectionTitle({ title, hint }) {
  return (
    <div className="mb-4">
      <h2 className="font-sans text-lg font-semibold text-white">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-slate-400">{hint}</p>}
    </div>
  )
}

export default function ReportIssue() {
  usePageTitle('Report an issue')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [photo, setPhoto] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [category, setCategory] = useState(CATEGORIES[params.get('category')] ? params.get('category') : '')
  const [description, setDescription] = useState('')
  const [address, setAddress] = useState('')
  const [coords, setCoords] = useState(null)
  const [geo, setGeo] = useState({ status: 'idle', message: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])

  const clearError = (key) => setErrors((e) => ({ ...e, [key]: undefined }))

  function acceptFile(file) {
    if (!file) return
    if (!file.type.startsWith('image/')) return setErrors((e) => ({ ...e, photo: 'That file isn’t an image. Choose a JPG, PNG or WebP photo.' }))
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) return setErrors((e) => ({ ...e, photo: `That photo is larger than ${MAX_PHOTO_MB} MB. Choose a smaller one.` }))
    setPhoto({ file, url: URL.createObjectURL(file) })
    clearError('photo')
  }

  function locate() {
    if (!('geolocation' in navigator)) {
      setGeo({ status: 'error', message: 'This browser can’t access GPS. Tap the map to place the pin instead.' })
      return
    }
    setGeo({ status: 'locating', message: '' })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGeo({ status: 'ok', message: `Location found, accurate to about ${Math.round(pos.coords.accuracy)} m. Drag the pin to adjust it.` })
        clearError('location')
      },
      (err) =>
        setGeo({
          status: 'error',
          message: err.code === 1
            ? 'Location access is blocked. Allow it in your browser settings, or tap the map to place the pin.'
            : 'We couldn’t get your location. Tap the map to place the pin instead.',
        }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    )
  }

  function pickOnMap(point) {
    setCoords(point)
    setGeo({ status: 'ok', message: 'Pin placed. Drag it to fine-tune the spot.' })
    clearError('location')
  }

  function validate() {
    const next = {}
    if (!photo) next.photo = 'Add a photo of the problem.'
    if (!category) next.category = 'Choose what kind of issue this is.'
    if (description.trim().length < MIN_DESCRIPTION) next.description = `Describe the problem in at least ${MIN_DESCRIPTION} characters.`
    if (!coords) next.location = 'Set the location with GPS, or tap the map to drop a pin.'
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const created = await complaintsService.create({
        photo: photo.file, description: description.trim(), category, latitude: coords.lat, longitude: coords.lng, address: address.trim(),
      })
      navigate(`/app/complaints/${created.id}`, { state: { justSubmitted: true } })
    } catch (err) {
      if (err.fields) {
        // The server re-validates everything; show its per-field messages next to the fields.
        setErrors({
          photo: err.fields.photo,
          category: err.fields.category,
          description: err.fields.description,
          location: err.fields.latitude || err.fields.longitude,
        })
      } else {
        setSubmitError(err)
      }
      setSubmitting(false)
    }
  }

  const errorCount = Object.values(errors).filter(Boolean).length

  return (
    <>
      <PageHeader title="Report an issue" subtitle="Add a photo and a location. Our AI will confirm the category and set the priority." />

      <form onSubmit={handleSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {/* Photo */}
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Photo" hint="A clear, well-lit photo helps the AI recognise the issue." />
            {photo ? (
              <div className="relative overflow-hidden rounded-xl ring-1 ring-white/10">
                <img src={photo.url} alt="Preview of the photo you selected" className="max-h-80 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-ink-950/85 text-white ring-1 ring-white/20 transition hover:bg-rose-500"
                  aria-label="Remove photo"
                >
                  <X className="size-4" />
                </button>
                <p className="truncate bg-ink-950/90 px-4 py-2 text-xs text-slate-400">{photo.file.name} · {(photo.file.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); acceptFile(e.dataTransfer.files?.[0]) }}
                className={`relative rounded-xl border-2 border-dashed transition focus-within:border-emerald-400 focus-within:bg-emerald-400/5 ${
                  dragging ? 'border-emerald-400 bg-emerald-400/10' : errors.photo ? 'border-rose-400/50' : 'border-white/15 hover:border-white/30'
                }`}
              >
                <input
                  id="photo" type="file" accept="image/*" className="absolute inset-0 size-full cursor-pointer opacity-0"
                  aria-describedby={errors.photo ? 'photo-error' : 'photo-hint'} aria-invalid={Boolean(errors.photo)} aria-required="true"
                  onChange={(e) => { acceptFile(e.target.files?.[0]); e.target.value = '' }}
                />
                <label htmlFor="photo" className="pointer-events-none flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <span className="grid size-12 place-items-center rounded-2xl bg-white/5 text-emerald-300 ring-1 ring-white/10"><ImagePlus className="size-6" aria-hidden="true" /></span>
                  <span className="font-medium text-white">Drop a photo here, or browse</span>
                  <span id="photo-hint" className="text-sm text-slate-500">JPG, PNG or WebP, up to {MAX_PHOTO_MB} MB</span>
                </label>
              </div>
            )}
            <FieldError id="photo-error">{errors.photo}</FieldError>
          </Card>

          {/* Details */}
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Details" />
            <fieldset aria-describedby={errors.category ? 'category-error' : undefined}>
              <legend className="mb-2 text-sm font-medium text-slate-200">Issue type</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {CATEGORY_LIST.map((c) => (
                  <label key={c.id} className="relative block cursor-pointer">
                    <input
                      type="radio" name="category" value={c.id} checked={category === c.id} className="peer sr-only"
                      onChange={() => { setCategory(c.id); clearError('category') }}
                    />
                    <span className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/3 px-3 py-4 text-center text-sm font-medium text-slate-300 transition hover:bg-white/6 peer-checked:border-emerald-400/60 peer-checked:bg-emerald-400/10 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-emerald-400">
                      <c.icon className={`size-6 ${c.iconText}`} aria-hidden="true" />
                      {c.label}
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">Not sure? Pick the closest match. The AI checks it against your photo.</p>
              <FieldError id="category-error">{errors.category}</FieldError>
            </fieldset>

            <div className="mt-6">
              <label htmlFor="description" className="mb-2 block text-sm font-medium text-slate-200">What’s the problem?</label>
              <textarea
                id="description" rows={4} maxLength={MAX_DESCRIPTION} value={description} aria-required="true"
                aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'description-error' : 'description-count'}
                onChange={(e) => { setDescription(e.target.value); if (e.target.value.trim().length >= MIN_DESCRIPTION) clearError('description') }}
                placeholder="For example: a deep pothole next to the bus stop, risky for two-wheelers at night."
                className="w-full resize-y rounded-xl border border-white/10 bg-ink-950/60 px-4 py-3 text-slate-100 placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/30 aria-[invalid=true]:border-rose-400/50"
              />
              <div className="mt-1.5 flex justify-between">
                <FieldError id="description-error">{errors.description}</FieldError>
                <p id="description-count" className="ml-auto text-xs tabular-nums text-slate-500">{description.length}/{MAX_DESCRIPTION}</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Location */}
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Location" hint="Use your GPS, or tap the map where the problem is." />
            <Button variant="secondary" icon={geo.status === 'locating' ? undefined : Crosshair} loading={geo.status === 'locating'} onClick={locate} className="w-full sm:w-auto">
              {geo.status === 'locating' ? 'Finding you…' : 'Use my current location'}
            </Button>
            <p aria-live="polite" className={`mt-3 min-h-5 text-sm ${geo.status === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>{geo.message}</p>
            <div className="mt-2">
              <LazyIssueMap picker value={coords} onPick={pickOnMap} center={coords || DEFAULT_MAP_CENTER} zoom={13} className="h-72" />
            </div>
            <p className="mt-2 text-xs tabular-nums text-slate-500">
              {coords ? `Pin at ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : 'No location selected yet'}
            </p>
            <FieldError id="location-error">{errors.location}</FieldError>

            <div className="mt-5">
              <label htmlFor="address" className="mb-2 block text-sm font-medium text-slate-200">Landmark or address <span className="font-normal text-slate-500">(optional)</span></label>
              <input
                id="address" type="text" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160}
                placeholder="Near the bus stop on 80 Feet Road"
                className="h-11 w-full rounded-xl border border-white/10 bg-ink-950/60 px-4 text-slate-100 placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
              />
            </div>
          </Card>

          {errorCount > 0 && (
            <div role="alert" className="rounded-xl border border-rose-400/25 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
              Please fix {errorCount} {errorCount === 1 ? 'field' : 'fields'} above before submitting.
            </div>
          )}
          {submitError && (
            <div role="alert" className="rounded-xl border border-rose-400/25 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
              Your complaint wasn’t sent. {submitError.message}
            </div>
          )}

          <Button type="submit" size="lg" icon={Send} loading={submitting} className="w-full">
            {submitting ? 'Submitting…' : 'Submit complaint'}
          </Button>
        </div>
      </form>
    </>
  )
}
