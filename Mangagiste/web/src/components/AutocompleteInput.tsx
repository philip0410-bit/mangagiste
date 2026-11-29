import React, { useState, useRef, useEffect } from 'react';

interface AutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  className: string;
  required?: boolean;
}

/**
 * Champ texte avec liste de suggestions affichée juste en dessous, qu'on
 * peut cliquer/toucher pour compléter. Remplace <input list="..."> +
 * <datalist>, dont le rendu (position, possibilité d'écrire par-dessus...)
 * est peu fiable, en particulier dans une WebView Android.
 */
export const AutocompleteInput: React.FC<AutocompleteInputProps> = ({
  value,
  onChange,
  suggestions,
  placeholder,
  className,
  required,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const filtered = suggestions
    .filter((s) => s.toLowerCase().includes(value.toLowerCase()))
    .slice(0, 8);

  return (
    <div className="relative" ref={containerRef}>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder={placeholder}
        className={className}
        required={required}
        autoComplete="off"
      />
      {isOpen && filtered.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-bg-input border border-white/10 rounded-xl shadow-xl z-30 max-h-48 overflow-y-auto">
          {filtered.map((s, i) => (
            <button
              type="button"
              key={i}
              onClick={() => {
                onChange(s);
                setIsOpen(false);
              }}
              className="w-full text-left px-4 py-2.5 text-sm text-white hover:bg-white/10 active:bg-white/15"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
