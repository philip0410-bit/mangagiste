import React, { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface CollapsibleMultiSelectProps {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
  getLabel?: (option: string) => string;
  footer?: React.ReactNode;
}

/**
 * Bouton qui affiche le nombre d'options sélectionnées, et déplie la liste
 * complète des options (en pastilles cliquables) en dessous au clic —
 * pour éviter qu'une longue liste (catégories, genres...) n'encombre le
 * formulaire en permanence.
 */
export const CollapsibleMultiSelect: React.FC<CollapsibleMultiSelectProps> = ({
  label,
  options,
  selected,
  onToggle,
  getLabel,
  footer,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const display = (option: string) => (getLabel ? getLabel(option) : option);

  return (
    <div className="bg-bg-card rounded-2xl p-4">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full flex items-center justify-between"
      >
        <span className="text-left">
          <span className="block text-xs text-gray-400 uppercase tracking-wide">{label}</span>
          <span className="block text-white text-sm mt-0.5">
            {selected.length > 0 ? selected.map(display).join(', ') : '—'}
          </span>
        </span>
        <ChevronDown
          size={18}
          className={`text-gray-400 shrink-0 ml-2 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-white/5">
          {options.map((option) => {
            const active = selected.includes(option);
            return (
              <button
                type="button"
                key={option}
                onClick={() => onToggle(option)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  active ? 'bg-primary text-white' : 'bg-white/5 text-gray-300'
                }`}
              >
                {active && <Check size={14} />}
                {display(option)}
              </button>
            );
          })}
        </div>
      )}

      {footer && <div className="mt-2">{footer}</div>}
    </div>
  );
};
