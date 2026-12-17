import { LogIn } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { homeFor, useAuth } from '../auth/authContext'
import AuthCard, { TextField } from '../components/auth/AuthCard'
import Button from '../components/ui/Button'
import { usePageTitle } from '../hooks/usePageTitle'
import { USE_SAMPLE_DATA } from '../services/dataSource'

/** Only follow same-site paths, never "//evil.com" or "https://...". */
const safeNext = (value) => (value && value.startsWith('/') && !value.startsWith('//') ? value : null)

export default function Login() {
  usePageTitle('Sign in')
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (USE_SAMPLE_DATA) return <Navigate to="/app" replace />
  if (user) return <Navigate to={safeNext(params.get('next')) || homeFor(user)} replace />

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    if (!form.email.trim()) found.email = 'Enter your email address.'
    if (!form.password) found.password = 'Enter your password.'
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const signedIn = await login(form)
      navigate(safeNext(params.get('next')) || homeFor(signedIn), { replace: true })
    } catch (err) {
      setFormError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to report issues and track your complaints."
      footer={<>New to CivicSense AI? <Link to="/register" className="font-semibold text-emerald-300 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <div role="alert" className="rounded-xl border border-rose-400/25 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">{formError}</div>}
        <TextField id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <TextField id="password" label="Password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} error={errors.password} />
        <Button type="submit" icon={LogIn} loading={submitting} className="w-full" size="lg">Sign in</Button>
      </form>
    </AuthCard>
  )
}
