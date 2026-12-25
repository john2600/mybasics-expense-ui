import { describe, expect, it } from 'vitest';
import { buildQuery, normalizeGroupedMovements } from './api';
import type { Movement } from '../types';

function movement(amount: number, type: 'E' | 'I' = 'E'): Movement {
  return {
    id: Math.random(),
    category_id: 1,
    category: 'Alimentacion',
    type,
    amount,
    description: 'test',
    date: '2026-12-10T00:00:00Z',
    hour: null,
    transaction_type: null,
    mail_uid: null,
    mail_message_id: null,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-10T00:00:00Z',
  };
}

describe('buildQuery', () => {
  it('sin parámetros no añade query string', () => {
    expect(buildQuery()).toBe('');
    expect(buildQuery({})).toBe('');
  });

  it('repite el parámetro en vez de separar por comas', () => {
    // El API rechaza `?category_id=3,2` con un 400: hay que repetirlo.
    expect(buildQuery({ category_id: [3, 2] })).toBe('?category_id=3&category_id=2');
  });

  it('un solo valor se comporta como antes', () => {
    expect(buildQuery({ category_id: 3 })).toBe('?category_id=3');
    expect(buildQuery({ category_id: ['3'] })).toBe('?category_id=3');
  });

  it('omite los valores vacíos', () => {
    // Una UI que siempre emite el parámetro no debe romper sin selección.
    expect(buildQuery({ category_id: [], date_from: '2026-12-01' })).toBe(
      '?date_from=2026-12-01',
    );
    expect(buildQuery({ category_id: '' })).toBe('');
  });

  it('ignora undefined', () => {
    expect(buildQuery({ type: undefined, date_to: '2026-12-31' })).toBe('?date_to=2026-12-31');
  });

  it('combina filtros distintos', () => {
    expect(buildQuery({ type: 'E', category_id: [1, 2] })).toBe(
      '?type=E&category_id=1&category_id=2',
    );
  });
});

describe('normalizeGroupedMovements', () => {
  describe('contrato nuevo: { incomes, expenses, balance, groups }', () => {
    it('respeta las cifras que envía el servidor', () => {
      const result = normalizeGroupedMovements({
        incomes: 12400,
        expenses: 201900,
        balance: -189500,
        groups: [
          {
            category: 'Alimentacion',
            incomes: 12400,
            expenses: 132400,
            balance: -120000,
            movements: [movement(132400), movement(12400, 'I')],
          },
        ],
      });

      expect(result.incomes).toBe(12400);
      expect(result.expenses).toBe(201900);
      expect(result.balance).toBe(-189500);
      expect(result.groups).toHaveLength(1);
    });

    it('no recalcula el balance aunque no cuadre con los nodos recibidos', () => {
      // Las cifras del servidor mandan: con `limit` describen solo las filas
      // que volvieron, y recalcularlas en cliente las contradiría.
      const result = normalizeGroupedMovements({
        incomes: 0,
        expenses: 50000,
        balance: -50000,
        groups: [
          { category: 'Alimentacion', incomes: 0, expenses: 42500, balance: -42500, movements: [] },
        ],
      });

      expect(result.expenses).toBe(50000);
      expect(result.balance).toBe(-50000);
    });

    it('rellena los huecos de una respuesta incompleta', () => {
      const result = normalizeGroupedMovements({} as never);

      expect(result).toEqual({ incomes: 0, expenses: 0, balance: 0, groups: [] });
    });
  });

  describe('contrato viejo: array plano de grupos con `total`', () => {
    it('interpreta el total como gasto y suma las cifras', () => {
      const result = normalizeGroupedMovements([
        { category: 'Alimentacion', total: 42500, movements: [movement(42500)] },
        { category: 'Restaurante', total: 7500, movements: [movement(7500)] },
      ]);

      expect(result.expenses).toBe(50000);
      expect(result.incomes).toBe(0);
      expect(result.balance).toBe(-50000);
      expect(result.groups.map(g => g.category)).toEqual(['Alimentacion', 'Restaurante']);
      expect(result.groups[0].expenses).toBe(42500);
    });

    it('sobrevive a un grupo sin total ni movimientos', () => {
      const result = normalizeGroupedMovements([{ category: 'Vacia' }]);

      expect(result.groups[0].expenses).toBe(0);
      expect(result.groups[0].movements).toEqual([]);
    });
  });

  it('devuelve el vacío sin payload', () => {
    expect(normalizeGroupedMovements(null)).toEqual({
      incomes: 0,
      expenses: 0,
      balance: 0,
      groups: [],
    });
    expect(normalizeGroupedMovements(undefined).groups).toEqual([]);
  });
});
