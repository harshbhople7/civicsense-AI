import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '../auth/authContext'
import AuthCard, { TextField } from '../components/auth/AuthCard'
import Button from '../components/ui/Button'
import { usePageTitle } from '../hooks/usePageTitle'
import { USE_SAMPLE_DATA } from '../services/dataSource'

export default function Register() {
  usePageTitle('Create account')
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (USE_SAMPLE_DATA) return <Navigate to="/app" replace />
  if (user) return <Navigate to={homeFor(user)} replace />

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  function validate() {
    const found = {}
    if (form.name.trim().length < 2) found.name = 'Enter your name.'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(form.email.trim())) found.email = 'Enter a valid email address.'
    if (form.password.length < 8) found.password = 'Use at least 8 characters.'
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) found.password = 'Include at least one letter and one number.'
    return found
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const created = await register({ ...form, name: form.name.trim(), email: form.email.trim() })
      navigate(homeFor(created), { replace: true })
    } catch (err) {
      // The server repeats the checks; show its per-field messages (for example "email already registered").
      if (err.fields) setErrors(err.fields)
      else setFormError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Report problems in your neighbourhood and follow every fix."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-300 hover:underline">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <div role="alert" className="rounded-xl border border-rose-400/25 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">{formError}</div>}
        <TextField id="name" label="Full name" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
        <TextField id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <TextField id="password" label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} hint="At least 8 characters, with a letter and a number." />
        <Button type="submit" icon={UserPlus} loading={submitting} className="w-full" size="lg">Create account</Button>
      </form>
    </AuthCard>
  )
}
