import React, { useEffect, useMemo, useState } from 'react';
import { MovementsGroup } from './MovementsGroup';
import { MovementItem } from './MovementItem';
import { MovementsTotals } from './MovementsTotals';
import { AddMovementForm } from './AddMovementForm';
import { CategoryMultiSelect } from './CategoryMultiSelect';
import { Button } from '../common/Button';
import { LoadingSpinner } from '../common/Loading';
import { ErrorMessage } from '../common/ErrorMessage';
import { useMovements, useDeleteMovement } from '../../hooks/useMovements';
import { useCategories } from '../../hooks/useCategories';
import { useDashboardData } from '../../hooks/useDashboardData';
import { flattenGroups, isAllCategoriesNode, missingCategoryNames } from '../../utils/groups';
import type { MovementQueryParams } from '../../services/api';
import type { GroupedByCategory, Movement } from '../../types';

// Referencia estable para el caso "todavía no hay datos": `data?.groups ?? []`
// crearía un array nuevo en cada render y obligaría a recalcular los `useMemo`
// que dependen de él aunque nada hubiera cambiado.
const NO_GROUPS: GroupedByCategory[] = [];

export const MovementsList: React.FC = () => {
  const [showForm, setShowForm] = useState(false);
  const [editingMovement, setEditingMovement] = useState<Movement | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | 'E' | 'I'>('all');
  // Vacío = todas las categorías, que es lo que el API entiende por "sin filtro".
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { defaultPeriod, incomeConfig } = useDashboardData();
  const { data: categories } = useCategories();

  // Siembra los inputs con el período de corte una sola vez, cuando la config
  // llega. `dateFrom` queda fuera de las dependencias a propósito: incluirlo
  // haría que vaciar el campo lo devolviera al período por defecto en vez de
  // dejarlo vacío, que es justo lo contrario de lo que el usuario pidió.
  useEffect(() => {
    if (defaultPeriod.from && !dateFrom) {
      setDateFrom(defaultPeriod.from);
      setDateTo(defaultPeriod.to);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultPeriod.from, defaultPeriod.to]);

  const isCustomDate = dateFrom !== defaultPeriod.from || dateTo !== defaultPeriod.to;

  const handleResetDates = () => {
    setDateFrom(defaultPeriod.from);
    setDateTo(defaultPeriod.to);
  };

  // Sin `limit` a propósito: el API lo aplica antes de agrupar, así que pedir
  // una página devolvería las cifras de esa página, no las del filtro.
  const params = useMemo<MovementQueryParams>(() => {
    const p: MovementQueryParams = {};
    if (dateFrom) p.date_from = dateFrom;
    if (dateTo) p.date_to = dateTo;
    if (typeFilter !== 'all') p.type = typeFilter;
    if (categoryIds.length) p.category_id = categoryIds;
    return p;
  }, [dateFrom, dateTo, typeFilter, categoryIds]);

  const { data, isLoading, error, refetch } = useMovements(params);

  const groups = data?.groups ?? NO_GROUPS;
  // Sin categorías seleccionadas el API responde un único nodo `all_categories`:
  // se pinta como lista plana, sin cabecera de grupo.
  const isFlat = groups.length === 1 && isAllCategoriesNode(groups[0]);
  const flatMovements = useMemo(() => flattenGroups(groups), [groups]);

  // Una categoría pedida sin movimientos en el rango no genera nodo. Sin avisar,
  // el usuario no sabe si no hubo gastos o si el filtro se perdió.
  const missing = useMemo(
    () => missingCategoryNames(categoryIds, categories, groups),
    [categoryIds, categories, groups],
  );

  // Las cifras son las del servidor: se acumulan desde los nodos y cubren
  // ingresos y gastos por separado, así que ya no hay que sumarlas en cliente.
  const totals = useMemo(
    () => ({
      expenses: data?.expenses ?? 0,
      incomes: data?.incomes ?? 0,
      net: data?.balance ?? 0,
      count: flatMovements.length,
    }),
    [data, flatMovements.length],
  );

  const deleteMovement = useDeleteMovement();

  const handleDelete = async (id: number) => {
    if (confirm('¿Eliminar este movimiento?')) {
      await deleteMovement.mutateAsync(id);
    }
  };

  const hasMovements = flatMovements.length > 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-800">Movimientos</h2>
        <Button onClick={() => setShowForm(true)}>+ Agregar</Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        {/* Type */}
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value as 'all' | 'E' | 'I')}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
        >
          <option value="all">Todos</option>
          <option value="E">Gastos</option>
          <option value="I">Ingresos</option>
        </select>

        {/* Categories — una, varias o ninguna */}
        <CategoryMultiSelect
          categories={categories}
          selected={categoryIds}
          onChange={setCategoryIds}
        />

        {/* Date range */}
        <div className="flex items-end gap-1.5">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Desde</label>
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Hasta</label>
            <input
              type="date"
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>
          {isCustomDate && (
            <button
              onClick={handleResetDates}
              className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-500 text-sm rounded-lg transition-colors self-end"
              title={`Volver al período de corte (día ${incomeConfig?.cut_day ?? '?'})`}
            >
              ↺
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <LoadingSpinner className="py-12" />
      ) : error ? (
        <ErrorMessage message="No se pudieron cargar los movimientos" onRetry={refetch} />
      ) : !hasMovements ? (
        <div className="text-center py-12 text-gray-400">
          <div className="text-4xl mb-3">📭</div>
          <p className="mb-3">
            {categoryIds.length
              ? 'No hay movimientos de esas categorías en este período'
              : 'No hay movimientos en este período'}
          </p>
          <Button onClick={() => setShowForm(true)}>Agregar movimiento</Button>
        </div>
      ) : (
        <>
          <MovementsTotals totals={totals} typeFilter={typeFilter} />

          {missing.length > 0 && (
            <p className="text-xs text-gray-400 mb-3">
              Sin movimientos en este período: {missing.join(', ')}
            </p>
          )}

          {isFlat ? (
            <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50">
              {flatMovements.map(m => (
                <MovementItem
                  key={m.id}
                  movement={m}
                  onEdit={() => setEditingMovement(m)}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map(g => (
                <MovementsGroup
                  key={g.category}
                  group={g}
                  onEdit={setEditingMovement}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </>
      )}

      {(showForm || editingMovement) && (
        <AddMovementForm
          movement={editingMovement ?? undefined}
          onClose={() => { setShowForm(false); setEditingMovement(null); }}
        />
      )}
    </div>
  );
};
