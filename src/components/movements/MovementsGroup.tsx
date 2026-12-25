import React from 'react';
import { MovementItem } from './MovementItem';
import { formatCurrency } from '../../utils/formatters';
import type { GroupedByCategory, Movement } from '../../types';

interface Props {
  group: GroupedByCategory;
  onEdit: (movement: Movement) => void;
  onDelete: (id: number) => void;
}

/**
 * Un nodo del listado agrupado: la categoría, sus cifras y sus movimientos.
 *
 * Las tres cifras vienen del servidor y se pintan tal cual. Solo se muestran
 * las que aplican: una categoría de gasto puro no gana nada enseñando un
 * "ingresos: $0", pero sí lo enseña si tuvo una devolución.
 */
export const MovementsGroup: React.FC<Props> = ({ group, onEdit, onDelete }) => (
  <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2.5 bg-gray-50 border-b border-gray-100">
      <h3 className="text-sm font-semibold text-gray-800 flex-1 min-w-0 truncate">
        {group.category}
      </h3>

      {group.expenses > 0 && (
        <span className="text-xs text-gray-400">
          Gastos <span className="text-sm font-semibold text-red-500">
            {formatCurrency(group.expenses)}
          </span>
        </span>
      )}
      {group.incomes > 0 && (
        <span className="text-xs text-gray-400">
          Ingresos <span className="text-sm font-semibold text-green-600">
            {formatCurrency(group.incomes)}
          </span>
        </span>
      )}
      {group.incomes > 0 && group.expenses > 0 && (
        <span className="text-xs text-gray-400">
          Balance <span className={`text-sm font-semibold ${
            group.balance < 0 ? 'text-red-500' : 'text-green-600'
          }`}>
            {formatCurrency(group.balance)}
          </span>
        </span>
      )}

      <span className="text-xs text-gray-400">
        {group.movements.length} {group.movements.length === 1 ? 'movimiento' : 'movimientos'}
      </span>
    </div>

    <div className="divide-y divide-gray-50">
      {group.movements.map(m => (
        <MovementItem
          key={m.id}
          movement={m}
          onEdit={() => onEdit(m)}
          onDelete={onDelete}
        />
      ))}
    </div>
  </div>
);
