import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import type { MovementQueryParams } from '../services/api';
import type { CreateMovementPayload, UpdateMovementPayload } from '../types';

/**
 * Listado agrupado por categoría.
 *
 * `params.category_id` admite un array: sin él el API responde un único nodo
 * `all_categories`; con uno o varios, un nodo por categoría. El array entra tal
 * cual en la clave de caché, así que cambiar la selección pide datos nuevos.
 */
export function useMovements(params?: MovementQueryParams) {
  return useQuery({
    queryKey: ['movements', params],
    queryFn: () => api.getMovements(params),
  });
}

export function useExpenses(params?: MovementQueryParams) {
  return useQuery({
    queryKey: ['expenses', params],
    queryFn: () => api.getExpenses(params),
  });
}

export function useMovementsSummary() {
  return useQuery({
    queryKey: ['movements-summary'],
    queryFn: api.getMovementsSummary,
  });
}

export function useCreateMovement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMovementPayload) => api.createMovement(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['movements'] });
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
    },
  });
}

export function useUpdateMovement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateMovementPayload }) =>
      api.updateMovement(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['movements'] });
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
    },
  });
}

export function useDeleteMovement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteMovement(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['movements'] });
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
    },
  });
}
