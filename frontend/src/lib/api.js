import axios from 'axios'

const api = axios.create({
  // Deployed: the API lives at the same address as the page, under /api.
  // On your computer: the API runs on port 5000.
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'),
  withCredentials: true, // send the login cookie with every request
})

// If the server says "you're not logged in" for a normal request, the session
// expired. Tell the app, so it can send the user back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? ''
    if (error.response?.status === 401 && !url.startsWith('/auth/')) {
      window.dispatchEvent(new Event('drivea:unauthorized'))
    }
    return Promise.reject(error)
  }
)

// Pull the server's message out of an error
export function getErrorMessage(error, fallback = 'Something went wrong') {
  if (error.response?.data?.message) return error.response.data.message
  if (error.request) return 'Cannot reach the server. Is the backend running?'
  return error.message || fallback
}

// Run an API call. If it fails, throw an Error with a readable message.
export async function unwrap(request) {
  try {
    return await request()
  } catch (err) {
    throw new Error(getErrorMessage(err), { cause: err })
  }
}

// Ask the API for a temporary link, then start the download
export async function downloadFrom(endpoint) {
  const { data } = await unwrap(() => api.get(endpoint, { params: { download: true } }))
  window.location.assign(data.url)
}

export default api