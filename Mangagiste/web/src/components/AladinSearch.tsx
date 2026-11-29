import React, { useEffect, useState } from 'react';
import { Search, Loader2, Key, BookOpen } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { AladinBook, getAladinKey, searchAladin, setAladinKey } from '../services/aladinApi';

interface AladinSearchProps {
  initialQuery?: string;
  preferVolume?: number; // tome mis en tête de liste
  autoSearch?: boolean; // lance la recherche dès l'ouverture
  onSelect: (book: AladinBook) => void;
}

const inputClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50';
const labelClass = 'block text-xs text-gray-400 uppercase tracking-wide mb-1.5';

export const AladinSearch: React.FC<AladinSearchProps> = ({ initialQuery = '', preferVolume, autoSearch, onSelect }) => {
  const { t } = useLanguage();
  const [key, setKey] = useState(getAladinKey());
  const [keyInput, setKeyInput] = useState('');
  const [editingKey, setEditingKey] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<AladinBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const runSearch = async (q = query) => {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    const outcome = await searchAladin(q, preferVolume);
    setResults(outcome.results);
    setSearched(true);
    if (outcome.status === 'error') setError(`${t('aladin_error')} ${outcome.errorMessage || ''}`);
    setLoading(false);
  };

  useEffect(() => {
    if (autoSearch && key && initialQuery.trim()) runSearch(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveKey = () => {
    setAladinKey(keyInput);
    setKey(getAladinKey());
    setKeyInput('');
    setEditingKey(false);
  };

  const needsKey = !key || editingKey;

  return (
    <div className="bg-bg-card rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <span className={labelClass}>{t('aladin_label')}</span>
        {key && !editingKey && (
          <button type="button" onClick={() => setEditingKey(true)} className="text-[11px] text-gray-500 underline mb-1.5">
            {t('aladin_key_change')}
          </button>
        )}
      </div>

      {needsKey ? (
        <div className="space-y-2">
          <p className="text-xs text-gray-400">{t('aladin_key_needed')}</p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Key size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={t('aladin_key_placeholder')}
                className={`${inputClass} pl-9`}
              />
            </div>
            <button
              type="button"
              onClick={saveKey}
              disabled={!keyInput.trim() && !editingKey}
              className="px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium disabled:opacity-40 shrink-0"
            >
              {t('aladin_key_save')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runSearch();
                  }
                }}
                placeholder={t('aladin_placeholder')}
                className={`${inputClass} pl-9`}
              />
              {loading && <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 animate-spin" />}
            </div>
            <button
              type="button"
              onClick={() => runSearch()}
              disabled={!query.trim() || loading}
              className="px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium disabled:opacity-40 shrink-0"
            >
              {t('search_btn')}
            </button>
          </div>

          {error && <p className="text-xs text-red-400 mt-3 break-words">{error}</p>}
          {!error && searched && !loading && results.length === 0 && (
            <p className="text-xs text-gray-500 mt-3">{t('aladin_no_results')}</p>
          )}
          {results.length > 0 && (
            <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
              {results.map((book, i) => (
                <button
                  type="button"
                  key={`${book.isbn13 || book.title}-${i}`}
                  onClick={() => onSelect(book)}
                  className="w-full flex items-center gap-3 bg-bg-input rounded-xl p-2 text-left hover:bg-white/10 transition-colors"
                >
                  <div className="w-10 h-14 rounded bg-white/5 overflow-hidden shrink-0 flex items-center justify-center">
                    {book.coverUrl ? (
                      <img src={book.coverUrl} alt={book.title} className="w-full h-full object-cover" />
                    ) : (
                      <BookOpen size={14} className="text-gray-600" />
                    )}
                  </div>
                  <span className="min-w-0">
                    <span className="block text-white text-sm font-medium truncate">{book.title}</span>
                    <span className="block text-gray-400 text-xs truncate">
                      {[book.author, book.publisher, book.pubDate].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <p className="text-xs text-gray-500 mt-2">{t('aladin_hint')}</p>
        </>
      )}
    </div>
  );
};
