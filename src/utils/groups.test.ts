import { describe, expect, it } from 'vitest';
import { flattenGroups, isAllCategoriesNode, missingCategoryNames } from './groups';
import type { Category, GroupedByCategory, Movement } from '../types';

function movement(date: string, amount = 1000): Movement {
  return {
    id: Math.random(),
    category_id: 1,
    category: 'Alimentacion',
    type: 'E',
    amount,
    description: 'test',
    date,
    hour: null,
    transaction_type: null,
    mail_uid: null,
    mail_message_id: null,
    created_at: date,
    updated_at: date,
  };
}

function group(category: string, movements: Movement[]): GroupedByCategory {
  const expenses = movements.reduce((s, m) => s + m.amount, 0);
  return { category, incomes: 0, expenses, balance: -expenses, movements };
}

const categories: Category[] = [
  { id: 1, name: 'Alimentacion', description: '', color: '', created_at: '', updated_at: '' },
  { id: 2, name: 'Restaurante', description: '', color: '', created_at: '', updated_at: '' },
  { id: 3, name: 'Transporte', description: '', color: '', created_at: '', updated_at: '' },
];

describe('isAllCategoriesNode', () => {
  it('reconoce el nodo sin filtro', () => {
    expect(isAllCategoriesNode(group('all_categories', []))).toBe(true);
  });

  it('una categoría real no lo es', () => {
    expect(isAllCategoriesNode(group('Alimentacion', []))).toBe(false);
  });

  it('tolera que todavía no haya datos', () => {
    expect(isAllCategoriesNode(undefined)).toBe(false);
  });
});

describe('flattenGroups', () => {
  it('devuelve lista vacía sin grupos', () => {
    expect(flattenGroups(undefined)).toEqual([]);
    expect(flattenGroups([])).toEqual([]);
  });

  it('ordena de más reciente a más antiguo entre nodos distintos', () => {
    // Cada nodo llega ordenado por su cuenta; al juntarlos se intercalan.
    const result = flattenGroups([
      group('Alimentacion', [movement('2026-12-10'), movement('2026-12-01')]),
      group('Restaurante', [movement('2026-12-15'), movement('2026-12-05')]),
    ]);

    expect(result.map(m => m.date)).toEqual([
      '2026-12-15',
      '2026-12-10',
      '2026-12-05',
      '2026-12-01',
    ]);
  });
});

describe('missingCategoryNames', () => {
  it('nombra la categoría pedida que no volvió', () => {
    // El API omite las categorías sin movimientos en el rango en vez de
    // devolver un nodo en cero.
    const missing = missingCategoryNames(
      ['1', '2'],
      categories,
      [group('Alimentacion', [movement('2026-12-10')])],
    );

    expect(missing).toEqual(['Restaurante']);
  });

  it('no nombra nada cuando volvieron todas', () => {
    const missing = missingCategoryNames(
      ['1', '2'],
      categories,
      [group('Alimentacion', []), group('Restaurante', [])],
    );

    expect(missing).toEqual([]);
  });

  it('sin selección no hay huecos que rellenar', () => {
    expect(missingCategoryNames([], categories, [group('all_categories', [])])).toEqual([]);
  });

  it('lista todas cuando la respuesta vino vacía', () => {
    expect(missingCategoryNames(['1', '3'], categories, [])).toEqual([
      'Alimentacion',
      'Transporte',
    ]);
  });

  it('ignora un id que ya no existe en el catálogo', () => {
    expect(missingCategoryNames(['99'], categories, [])).toEqual([]);
  });
});
