const BASE = '/api'

async function get(path) {
  const r = await fetch(`${BASE}${path}`)
  if (!r.ok) throw new Error(`GET ${path} → ${r.status}`)
  return r.json()
}

async function post(path, body) {
  const r = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`POST ${path} → ${r.status}`)
  return r.json()
}

export const api = {
  health: () => get('/health'),
  secciones: () => get('/secciones'),
  layer: (k) => get(`/layer/${k}`),
  kpis: () => get('/kpis'),
  seccionesList: () => get('/secciones/list'),
  simulate: (policies) => post('/simulate', { policies }),
  optimalSolutions: (k = 10, budget, priority) => {
    const qs = new URLSearchParams({ top_k: String(k) })
    if (budget) qs.set('budget_eur', String(budget))
    if (priority) qs.set('priority', priority)
    return get(`/optimal_solutions?${qs.toString()}`)
  },
  fitBudget: (budget, k = 12, priority) => {
    const qs = new URLSearchParams({ budget_eur: String(budget), top_k: String(k) })
    if (priority) qs.set('priority', priority)
    return get(`/fit_budget?${qs.toString()}`)
  },
  chat: (messages) => post('/chat', { messages }),
}
