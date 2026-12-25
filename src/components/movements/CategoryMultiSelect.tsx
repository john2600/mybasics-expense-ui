import React, { useEffect, useRef, useState } from 'react';
import type { Category } from '../../types';

interface Props {
  categories: Category[] | undefined;
  /** Ids seleccionados. Vacío significa "todas las categorías". */
  selected: string[];
  onChange: (next: string[]) => void;
}

/**
 * Selector de varias categorías.
 *
 * Un `<select multiple>` nativo obliga a mantener Ctrl pulsado y no se entiende
 * sin explicarlo, así que esto es un desplegable con casillas. La selección
 * vacía es un estado válido y el valor por defecto: el API devuelve entonces
 * todos los movimientos en un único nodo.
 */
export const CategoryMultiSelect: React.FC<Props> = ({ categories, selected, onChange }) => {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Cerrar al hacer clic fuera: el listener vive en `document`, que es un
  // sistema externo a React, así que toca `useEffect` con su limpieza.
  useEffect(() => {
    if (!open) return;

    const onClickOutside = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };

    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter(s => s !== id) : [...selected, id]);
  };

  const label =
    selected.length === 0
      ? 'Todas las categorías'
      : selected.length === 1
        ? categories?.find(c => String(c.id) === selected[0])?.name ?? '1 categoría'
        : `${selected.length} categorías`;

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`text-sm border rounded-lg px-3 py-1.5 flex items-center gap-2 transition-colors
          ${selected.length
            ? 'border-blue-400 bg-blue-50 text-blue-700'
            : 'border-gray-200 text-gray-600 hover:bg-gray-50'
          }`}
      >
        <span className="max-w-[160px] truncate">{label}</span>
        <span className="text-gray-400 text-xs">▾</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute z-30 mt-1 w-60 max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg py-1"
        >
          {!categories?.length ? (
            <p className="px-3 py-2 text-xs text-gray-400">No hay categorías</p>
          ) : (
            <>
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="w-full text-left px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-50"
                >
                  Limpiar selección
                </button>
              )}
              {categories.map(c => {
                const id = String(c.id);
                const checked = selected.includes(id);
                return (
                  <label
                    key={c.id}
                    role="option"
                    aria-selected={checked}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(id)}
                      className="rounded border-gray-300 text-blue-500 focus:ring-blue-400"
                    />
                    <span className="truncate">{c.name}</span>
                  </label>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
};
