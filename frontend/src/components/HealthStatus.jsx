import { useEffect, useState } from 'react'
import { getHealth } from '../services/healthService'

function StatusRow({ label, ok, detail }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
      <div>
        <p className="font-medium text-slate-800">{label}</p>
        {detail && <p className="text-sm text-slate-500">{detail}</p>}
      </div>
      <span
        className={`rounded-full px-3 py-1 text-sm font-semibold ${
          ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
        }`}
      >
        {ok ? 'Online' : 'Offline'}
      </span>
    </div>
  )
}

/** Resolves to the next UI state. Never throws. */
async function fetchHealthState() {
  try {
    return { loading: false, data: await getHealth(), error: null }
  } catch (error) {
    return { loading: false, data: null, error }
  }
}

export default function HealthStatus() {
  // Starts in the loading state, so the first fetch needs no synchronous setState.
  const [state, setState] = useState({ loading: true, data: null, error: null })

  useEffect(() => {
    let cancelled = false
    fetchHealthState().then((next) => {
      if (!cancelled) setState(next)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const recheck = () => {
    setState((s) => ({ ...s, loading: true, error: null }))
    fetchHealthState().then(setState)
  }

  const { loading, data, error } = state

  return (
    <section className="w-full max-w-md space-y-3">
      {loading && <p className="text-slate-500">Checking system status…</p>}

      {error && !loading && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
          {error.message}
        </div>
      )}

      {data && !loading && (
        <>
          <StatusRow label="Backend API" ok={data.status !== undefined} detail={`Service: ${data.service}`} />
          <StatusRow
            label="MySQL database"
            ok={data.database?.connected === true}
            detail={data.database?.connected ? `Server ${data.database.server_version}` : data.database?.error}
          />
        </>
      )}

      <button
        type="button"
        onClick={recheck}
        disabled={loading}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
      >
        Re-check
      </button>
    </section>
  )
}
