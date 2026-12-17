import type {
  AutomatedLayerResponse,
  ChangeAnalysisResponse,
  DashboardOverview,
  EnvironmentalAlert,
  GeneratedReportItem,
  GeocodeResult,
  LayerType,
  LocationItem,
  PredictiveRiskResponse,
  SatelliteScene,
  User,
  WeatherSnapshot,
} from '../types/api'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

function getToken(): string | null {
  return localStorage.getItem('terrascope_token')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  const resp = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (!resp.ok) {
    let msg = `Request failed (${resp.status})`
    try {
      const err = await resp.json()
      msg = err.detail || msg
    } catch {
      // keep default
    }
    throw new Error(msg)
  }
  return resp.json() as Promise<T>
}

export const api = {
  getDashboardOverview: () => request<DashboardOverview>('/dashboard/overview'),

  getLocations: (q = '', state = '') => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (state) params.set('state', state)
    const qs = params.toString()
    return request<LocationItem[]>(`/locations${qs ? `?${qs}` : ''}`)
  },

  searchPlaces: (q: string) =>
    request<GeocodeResult[]>(`/locations/search?q=${encodeURIComponent(q)}`),

  createOrSelectCustomLocation: (payload: {
    name: string
    district?: string | null
    state?: string | null
    country?: string | null
    latitude: number
    longitude: number
    area_sq_km?: number
    primary_focus?: string
  }) =>
    request<LocationItem>('/locations/custom', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateLayer: (payload: {
    location_id: number
    layer_type: LayerType
    date_before?: string
    date_after?: string
  }) =>
    request<AutomatedLayerResponse>('/layers/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSatelliteScenes: (locationId: number, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams({ location_id: String(locationId) })
    if (startDate) params.set('start_date', startDate)
    if (endDate) params.set('end_date', endDate)
    return request<{ location_id: number; location_name: string; scenes: SatelliteScene[]; provenance: any }>(
      `/satellite/scenes?${params.toString()}`
    )
  },

  getWeather: (locationId: number) =>
    request<WeatherSnapshot>(`/satellite/weather?location_id=${locationId}`),

  runAnalysis: (payload: {
    location_id: number
    date_before: string
    date_after: string
    scene_before_id?: string
    scene_after_id?: string
  }) =>
    request<ChangeAnalysisResponse>('/analysis/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAnalysisHistory: (locationId: number) =>
    request<any[]>(`/analysis/history/${locationId}`),

  getPredictiveRisk: (locationId: number) =>
    request<PredictiveRiskResponse>(`/risk/${locationId}`),

  getAlerts: (filters?: { category?: string; severity?: string; status?: string; q?: string }) => {
    const params = new URLSearchParams()
    if (filters?.category && filters.category !== 'All') params.set('category', filters.category)
    if (filters?.severity && filters.severity !== 'All') params.set('severity', filters.severity)
    if (filters?.status && filters.status !== 'All') params.set('status', filters.status)
    if (filters?.q) params.set('q', filters.q)
    const qs = params.toString()
    return request<EnvironmentalAlert[]>(`/alerts${qs ? `?${qs}` : ''}`)
  },

  reviewAlert: (alertId: number, status: 'reviewed' | 'resolved' | 'active', reviewerName?: string) =>
    request<EnvironmentalAlert>(`/alerts/${alertId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reviewer_name: reviewerName }),
    }),

  getReports: () => request<GeneratedReportItem[]>('/reports'),

  generateReport: (payload: { location_id: number; date_before?: string; date_after?: string }) =>
    request<GeneratedReportItem>('/reports/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReportDownloadUrl: (reportId: number) => `${API_BASE}/reports/${reportId}/download`,

  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { email: string; full_name: string; organization: string; password: string }) =>
    request<{ access_token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    request<{ access_token: string; user: User }>('/auth/demo-login', {
      method: 'POST',
    }),

  getMe: () => request<User>('/auth/me'),
}
