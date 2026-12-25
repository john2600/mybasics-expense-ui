import { ALL_CATEGORIES } from '../types';
import type { Category, GroupedByCategory, Movement } from '../types';

/**
 * ¿La respuesta viene sin filtrar por categoría?
 *
 * El API empaqueta ese caso en un único nodo etiquetado `all_categories`, para
 * que el cliente no necesite un camino aparte. Distinguirlo importa solo en la
 * presentación: ese nodo se pinta como una lista plana, no como un grupo con
 * nombre de categoría.
 */
export function isAllCategoriesNode(group: GroupedByCategory | undefined): boolean {
  return group?.category === ALL_CATEGORIES;
}

/**
 * Aplana los nodos en una única lista ordenada de más reciente a más antiguo.
 *
 * Dentro de cada nodo el API ya devuelve los movimientos ordenados, pero entre
 * nodos no hay orden global: hay que reordenar al juntarlos.
 */
export function flattenGroups(groups: GroupedByCategory[] | undefined): Movement[] {
  if (!groups?.length) return [];

  return groups
    .flatMap(g => g.movements)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Nombres de las categorías que se pidieron y no volvieron en la respuesta.
 *
 * El API no devuelve un nodo con ceros para una categoría sin movimientos en el
 * rango: simplemente la omite. Pedir dos y recibir un nodo deja al usuario sin
 * saber si la otra no tuvo gastos o si el filtro falló, así que la UI rellena
 * ese hueco por su cuenta.
 */
export function missingCategoryNames(
  selectedIds: string[],
  categories: Category[] | undefined,
  groups: GroupedByCategory[] | undefined,
): string[] {
  if (!selectedIds.length || !categories?.length) return [];

  const present = new Set((groups ?? []).map(g => g.category));

  return selectedIds
    .map(id => categories.find(c => String(c.id) === id)?.name)
    .filter((name): name is string => !!name && !present.has(name));
}
