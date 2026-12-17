import { useCallback, useEffect, useState } from 'react'

/**
 * Runs an async function when `deps` change and exposes { data, error, loading, reload }.
 * `loading` is derived (result key !== request key) so no state is set synchronously in the effect.
 */
export function useAsync(fn, deps = []) {
  const [tick, setTick] = useState(0)
  const [result, setResult] = useState({ key: null, data: null, error: null })
  const key = `${tick}:${JSON.stringify(deps)}`

  useEffect(() => {
    let cancelled = false
    fn().then(
      (data) => !cancelled && setResult({ key, data, error: null }),
      (error) => !cancelled && setResult({ key, data: null, error }),
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const loading = result.key !== key
  return { data: loading ? null : result.data, error: loading ? null : result.error, loading, reload }
}
