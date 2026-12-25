// Relativa por defecto: la sirve el proxy de Vite (ver vite.config.ts). Con
// tokens el proxy ya no es imprescindible — no se envían cookies, así que el
// `Allow-Origin: *` del API bastaría — pero evita depender de su CORS.
const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

/** Error de un endpoint protegido sin token válido (401). */
export class UnauthorizedError extends Error {
  constructor(message = 'not authenticated') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Rutas públicas que también responden 401: en `/tokens/authentication` un 401
 * significa credenciales inválidas, no un token caducado, así que no debe
 * disparar el cierre de sesión global.
 *
 * Si añades una ruta pública nueva, regístrala aquí o su 401 echará al usuario.
 */
const PUBLIC_PATHS = ['/user', '/user/activate', '/tokens/authentication'];

let onUnauthorized: (() => void) | null = null;

/** Registra qué hacer cuando el backend rechaza el token. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

let authToken: string | null = null;

/**
 * Token que se enviará como `Authorization: Bearer` en cada petición.
 *
 * Vive en un módulo, no en el estado de React, porque `request` se llama desde
 * hooks y servicios que no tienen acceso al contexto. `AuthProvider` es el
 * único que debería escribirlo.
 */
export function setAuthToken(token: string | null) {
  authToken = token;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      // La sesión viaja en la cabecera, ya no en la cookie `session`.
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...options?.headers,
    },
  });

  if (res.status === 401) {
    const json = await res.json().catch(() => ({}));
    if (!PUBLIC_PATHS.includes(path.split('?')[0])) onUnauthorized?.();
    throw new UnauthorizedError((json as { error?: string }).error || 'not authenticated');
  }

  if (res.status === 204) return undefined as T;

  // No todo lo que devuelve el API es JSON: el 404 del router de chi es texto
  // plano, y parsearlo a ciegas enterraba el error real bajo un fallo de JSON.
  const body = await res.text();
  let json: { data?: unknown; error?: string } = {};

  if (body) {
    try {
      json = JSON.parse(body);
    } catch {
      throw new Error(
        res.ok ? 'El servidor devolvió una respuesta no válida' : `HTTP ${res.status}: ${body.slice(0, 120)}`,
      );
    }
  }

  if (!res.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }

  return json.data as T;
}

export { request };

/**
 * Valores que acepta un filtro de listado. El array es lo que permite repetir
 * un parámetro en la URL (`?category_id=3&category_id=2`).
 */
export type QueryValue = string | number | Array<string | number>;

/** Filtros de `/movements` y `/movements/expenses`. */
export type MovementQueryParams = Record<string, QueryValue | undefined>;

/**
 * Construye el query string repitiendo los parámetros con varios valores.
 *
 * `category_id` es **repetible**, no una lista separada por comas: el API
 * rechaza `?category_id=3,2` con un 400. `URLSearchParams.append` da justo la
 * forma correcta. Los valores vacíos se omiten, que es lo que mantiene viva una
 * UI que siempre emite el parámetro aunque no haya nada seleccionado.
 */
export function buildQuery(params?: MovementQueryParams): string {
  if (!params) return '';

  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;

    for (const item of Array.isArray(value) ? value : [value]) {
      const str = String(item);
      if (str !== '') qs.append(key, str);
    }
  }

  const out = qs.toString();
  return out ? `?${out}` : '';
}

/**
 * Normaliza la respuesta de `GET /movements` a `GroupedMovements`.
 *
 * El endpoint devolvía un array plano de grupos, cada uno con un único `total`,
 * y ahora devuelve `{ incomes, expenses, balance, groups }`. Aceptamos las dos
 * formas porque la instancia local del API puede ir por detrás del código Go;
 * con la forma vieja el `total` se interpreta como gasto, que es lo que era en
 * la práctica, y las cifras se suman en cliente.
 *
 * **Se puede borrar en cuanto todos los entornos sirvan la forma nueva.** Las
 * cifras autoritativas son las del servidor: no las recalculamos.
 */
export function normalizeGroupedMovements(
  payload:
    | import('../types').GroupedMovements
    | Array<{ category: string; total?: number; movements?: import('../types').Movement[] }>
    | null
    | undefined,
): import('../types').GroupedMovements {
  const empty = { incomes: 0, expenses: 0, balance: 0, groups: [] };
  if (!payload) return empty;

  if (Array.isArray(payload)) {
    const groups = payload.map(g => ({
      category: g.category,
      incomes: 0,
      expenses: g.total ?? 0,
      balance: -(g.total ?? 0),
      movements: g.movements ?? [],
    }));
    const expenses = groups.reduce((sum, g) => sum + g.expenses, 0);
    return { incomes: 0, expenses, balance: -expenses, groups };
  }

  return {
    incomes: payload.incomes ?? 0,
    expenses: payload.expenses ?? 0,
    balance: payload.balance ?? 0,
    groups: payload.groups ?? [],
  };
}

/**
 * Normaliza la respuesta de `/movements/expenses` a `ExpenseList`.
 *
 * El endpoint devolvía un `Movement[]` plano y ahora devuelve
 * `{ total, movements }`. Aceptamos ambas formas porque una instancia del API
 * anterior al cambio sigue sirviendo la vieja, y ahí el total se suma en
 * cliente. **Se puede borrar en cuanto todos los entornos estén al día**; el
 * total autoritativo es el del servidor.
 */
export function normalizeExpenseList(
  payload: import('../types').ExpenseList | import('../types').Movement[] | null | undefined,
): import('../types').ExpenseList {
  if (!payload) return { total: 0, movements: [] };

  if (Array.isArray(payload)) {
    return {
      total: payload.reduce((sum, m) => sum + m.amount, 0),
      movements: payload,
    };
  }

  return {
    total: payload.total ?? 0,
    movements: payload.movements ?? [],
  };
}

async function downloadExport(format: string, months: number): Promise<{ blob: Blob; filename: string }> {
  const qs = new URLSearchParams({ format, months: String(months) });
  // No pasa por `request` porque devuelve un blob, así que pone el token a mano.
  const res = await fetch(`${BASE_URL}/reports/export?${qs}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error((json as { error?: string }).error || `HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const ext = format === 'csv' ? 'csv' : format === 'pdf' ? 'pdf' : 'json';
  return { blob, filename: `expenses_export.${ext}` };
}

export const api = {
  // Categories
  getCategories: () => request<import('../types').Category[]>('/categories'),
  getCategory: (id: number) => request<import('../types').Category>(`/categories/${id}`),
  createCategory: (payload: import('../types').CategoryCreateRequest) =>
    request<import('../types').Category>('/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id: number, payload: import('../types').CategoryUpdateRequest) =>
    request<import('../types').Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCategory: (id: number) => request<void>(`/categories/${id}`, { method: 'DELETE' }),

  // Movements
  getMovements: async (params?: MovementQueryParams) => {
    const data = await request<
      | import('../types').GroupedMovements
      | Array<{ category: string; total?: number; movements?: import('../types').Movement[] }>
    >(`/movements${buildQuery(params)}`);
    return normalizeGroupedMovements(data);
  },
  getExpenses: async (params?: MovementQueryParams) => {
    const data = await request<import('../types').ExpenseList | import('../types').Movement[]>(
      `/movements/expenses${buildQuery(params)}`,
    );
    return normalizeExpenseList(data);
  },
  getMovementsSummary: () => request<import('../types').MonthlySummary[]>('/movements/summary'),
  getMovement: (id: number) => request<import('../types').Movement>(`/movements/${id}`),
  createMovement: (payload: import('../types').CreateMovementPayload) =>
    request<import('../types').Movement>('/movements', { method: 'POST', body: JSON.stringify(payload) }),
  updateMovement: (id: number, payload: import('../types').UpdateMovementPayload) =>
    request<import('../types').Movement>(`/movements/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMovement: (id: number) => request<void>(`/movements/${id}`, { method: 'DELETE' }),

  // Balance
  getBalance: (params?: { date_from?: string; date_to?: string }) => {
    const qs = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : '';
    return request<import('../types').BalanceSummary>(`/balance${qs}`);
  },

  // Balance periods (carry-over)
  getBalancePeriods: () => request<import('../types').BalancePeriod[]>('/balance/periods'),

  // Income config
  getIncomeConfig: () => request<import('../types').IncomeConfig>('/incomes/config'),
  updateIncomeConfig: (payload: Partial<import('../types').IncomeConfig>) =>
    request<import('../types').IncomeConfig>('/incomes/config', { method: 'PUT', body: JSON.stringify(payload) }),

  // Reports
  getExportJson: (months: number) => {
    const qs = new URLSearchParams({ format: 'json', months: String(months) });
    return request<import('../types').ExportReport>(`/reports/export?${qs}`);
  },
  downloadExport: (format: string, months: number) => downloadExport(format, months),
};
