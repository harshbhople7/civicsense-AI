import { ApiError, apiClient } from './apiClient'

/**
 * The backend answers 503 with the health details in `data` when the API is up but MySQL is down.
 * That is still a valid health report, not a transport failure, so return it instead of throwing.
 */
export async function getHealth() {
  try {
    return await apiClient.get('/health')
  } catch (err) {
    if (err instanceof ApiError && err.status === 503 && err.data?.data?.database) {
      return err.data.data
    }
    throw err
  }
}
