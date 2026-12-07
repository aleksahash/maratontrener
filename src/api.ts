import type { Plan, PlanSummary } from '../shared/contracts.js';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors?: Record<string, string>,
  ) {
    super(message);
  }
}

export async function api<T = { ok: boolean }>(
  url: string,
  method = 'GET',
  data?: object,
): Promise<T> {
  const response = await fetch(url, {
    method,
    signal: AbortSignal.timeout(8000),
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok)
    throw new ApiError(
      result.message ?? 'Proveri unete podatke.',
      response.status,
      result.errors,
    );
  return result;
}

export const message = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : 'Veza sa serverom nije dostupna. Pokušaj ponovo.';
export const km = (value: number | null) =>
  Number(value).toLocaleString('sr-Latn-RS', { maximumFractionDigits: 3 });
export const planUrl = (id: number) => '/api/planovi/' + id;
export const planLink = (id: number) => '/moj-plan?id=' + id;
export const listPlans = () => api<PlanSummary[]>('/api/planovi');
export const getPlan = (id: number) => api<Plan>(planUrl(id));
