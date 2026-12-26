import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  PlusIcon,
  SearchIcon,
} from './ScoutIcons';
import type { Language, SelectOptionItem } from '../types/scout';

interface BaseProps {
  id: string;
  lang: Language;
  value: string;
  onChange: (nextValue: string) => void;
  onBlur?: () => void;
  options: SelectOptionItem[];
  placeholder: string;
  hasError?: boolean;
  isValid?: boolean;
  required?: boolean;
}

function normalizeSearchText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[-_]/g, ' ');
}

function groupOptions(options: SelectOptionItem[]) {
  const groups: { name: string | null; items: SelectOptionItem[] }[] = [];
  const indexMap = new Map<string | null, number>();

  for (const item of options) {
    const key = item.group ?? null;
    const existingIdx = indexMap.get(key);
    if (existingIdx !== undefined) {
      groups[existingIdx].items.push(item);
    } else {
      indexMap.set(key, groups.length);
      groups.push({ name: key, items: [item] });
    }
  }

  return groups;
}

interface ScoutSelectProps extends BaseProps {
  disabled?: boolean;
}

/**
 * Polished institutional dropdown select matching the Scout portal design.
 * Supports option metadata (e.g. troop schedule, stage age range), badges,
 * full keyboard navigation, and smooth animated open state.
 */
export function ScoutSelect({
  id,
  lang,
  value,
  onChange,
  onBlur,
  options,
  placeholder,
  hasError = false,
  isValid = false,
  required = false,
  disabled = false,
}: ScoutSelectProps) {
  const isAr = lang === 'ar';
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const grouped = useMemo(() => groupOptions(options), [options]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        onBlur?.();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen, onBlur]);

  useEffect(() => {
    if (!isOpen) return;
    const idx = options.findIndex((o) => o.value === value);
    setActiveIndex(idx >= 0 ? idx : 0);
  }, [isOpen, options, value]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(
      `[data-opt-index="${activeIndex}"]`
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setActiveIndex((prev) => (prev + 1 < options.length ? prev + 1 : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : options.length - 1));
      return;
    }
    if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (e.key === 'End' && isOpen) {
      e.preventDefault();
      setActiveIndex(options.length - 1);
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && isOpen && activeIndex >= 0) {
      e.preventDefault();
      const opt = options[activeIndex];
      if (opt) handleSelect(opt.value);
    }
  };

  let runningIndex = -1;

  return (
    <div ref={wrapperRef} className={`relative ${isOpen ? 'z-30' : 'z-10'}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-required={required}
        aria-invalid={hasError}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`scout-input flex items-center justify-between gap-2 text-start cursor-pointer transition-all ${
          hasError
            ? 'scout-input-error'
            : isOpen
            ? 'bg-white border-[#073B70] ring-2 ring-[#073B70]/14'
            : isValid
            ? 'scout-input-valid'
            : ''
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        <span className="min-w-0 flex-1 flex items-center gap-2 truncate">
          {selectedOption ? (
            <>
              <span className="font-semibold text-[#0F172A] truncate">
                {selectedOption.label}
              </span>
              {selectedOption.meta && (
                <span className="text-[11.5px] font-medium text-[#64748B] truncate hidden sm:inline">
                  • {selectedOption.meta}
                </span>
              )}
            </>
          ) : (
            <span className="text-[#7A8B9E] truncate">{placeholder}</span>
          )}
        </span>
        <ChevronDownIcon
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#073B70]' : 'text-[#64748B]'
          }`}
        />
      </button>

      {isOpen && (
        <div
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label={placeholder}
          className="scout-dropdown-panel scout-dropdown-scroll absolute top-[calc(100%+6px)] inset-x-0 z-50 max-h-68 overflow-y-auto rounded-xl bg-white border border-[#CBD5E1] shadow-[0_14px_34px_rgba(7,59,112,0.14),0_2px_6px_rgba(7,59,112,0.06)] p-1.5"
        >
          {grouped.map((group) => (
            <div key={group.name ?? 'default'} className="mb-1 last:mb-0">
              {group.name && (
                <div className="px-2.5 py-1.5 text-[10.5px] font-extrabold text-[#64748B] tracking-wide border-b border-[#F1F5F9] mb-1">
                  {group.name}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((opt) => {
                  runningIndex += 1;
                  const currentIdx = runningIndex;
                  const isSelected = opt.value === value;
                  const isHighlighted = currentIdx === activeIndex;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      data-opt-index={currentIdx}
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(currentIdx)}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full text-start px-3 py-2.5 rounded-lg flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#073B70] text-white'
                          : isHighlighted
                          ? 'bg-[#EEF4FC] text-[#073B70]'
                          : 'text-[#1E293B] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-bold leading-snug">
                            {opt.label}
                          </span>
                          {opt.badge && (
                            <span
                              className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded leading-none ${
                                isSelected
                                  ? 'bg-white/20 text-[#FDBA74]'
                                  : 'bg-[#FEF2E8] text-[#C4550B] border border-[#F47721]/30'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.meta && (
                          <span
                            className={`block text-[11px] mt-0.5 leading-tight ${
                              isSelected ? 'text-slate-200' : 'text-[#64748B]'
                            }`}
                          >
                            {opt.meta}
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <CheckIcon
                          className="w-4 h-4 shrink-0 text-[#FDBA74]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="sr-only" aria-live="polite">
            {isAr ? `${options.length} خيارات متاحة` : `${options.length} options`}
          </div>
        </div>
      )}
    </div>
  );
}

interface ScoutComboboxProps extends BaseProps {
  customPromptTitle?: string;
  customPlaceholder?: string;
  emptyHint?: string;
  allowCustom?: boolean;
  clearable?: boolean;
  showSearchIcon?: boolean;
  maxMenuHeightClass?: string;
}

/**
 * Searchable & custom-entry combobox designed for Safi & surrounding localities,
 * scout talents, and education levels. Users can pick from clean grouped options
 * OR type any unlisted value directly with instant visual confirmation.
 */
export function ScoutCombobox({
  id,
  lang,
  value,
  onChange,
  onBlur,
  options,
  placeholder,
  customPromptTitle,
  emptyHint,
  allowCustom = true,
  clearable = true,
  showSearchIcon = false,
  hasError = false,
  isValid = false,
  required = false,
  maxMenuHeightClass = 'max-h-68',
}: ScoutComboboxProps) {
  const isAr = lang === 'ar';
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const normalizedQuery = normalizeSearchText(query);

  const filteredOptions = useMemo(() => {
    if (!isFiltering || !normalizedQuery) return options;
    return options.filter((opt) => {
      const hay = normalizeSearchText(
        `${opt.label} ${opt.value} ${opt.meta ?? ''} ${opt.group ?? ''}`
      );
      return hay.includes(normalizedQuery);
    });
  }, [options, isFiltering, normalizedQuery]);

  const exactMatchExists = useMemo(() => {
    const target = normalizeSearchText(value);
    if (!target) return false;
    return options.some((opt) => normalizeSearchText(opt.value) === target);
  }, [options, value]);

  const showCustomAction = useMemo(() => {
    if (!allowCustom) return false;
    const trimmed = value.trim();
    if (!trimmed) return false;
    return !exactMatchExists;
  }, [allowCustom, value, exactMatchExists]);

  const grouped = useMemo(() => groupOptions(filteredOptions), [filteredOptions]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsFiltering(false);
        setQuery('');
        onBlur?.();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen, onBlur]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(
      `[data-opt-index="${activeIndex}"]`
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  const handleOpen = () => {
    if (!isOpen) {
      setIsOpen(true);
      setIsFiltering(false);
      setQuery('');
      setActiveIndex(-1);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    onChange(next);
    setQuery(next);
    setIsFiltering(next.trim().length > 0);
    setIsOpen(true);
    setActiveIndex(0);
  };

  const handleSelectOption = (nextVal: string) => {
    onChange(nextVal);
    setQuery('');
    setIsFiltering(false);
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleClear = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onChange('');
    setQuery('');
    setIsFiltering(false);
    setIsOpen(true);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
        setIsFiltering(false);
        setQuery('');
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        handleOpen();
        return;
      }
      if (filteredOptions.length > 0) {
        setActiveIndex((prev) =>
          prev + 1 < filteredOptions.length ? prev + 1 : 0
        );
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        handleOpen();
        return;
      }
      if (filteredOptions.length > 0) {
        setActiveIndex((prev) =>
          prev - 1 >= 0 ? prev - 1 : filteredOptions.length - 1
        );
      }
      return;
    }
    if (e.key === 'Enter' && isOpen) {
      if (activeIndex >= 0 && filteredOptions[activeIndex]) {
        e.preventDefault();
        handleSelectOption(filteredOptions[activeIndex].value);
      } else if (allowCustom && value.trim()) {
        e.preventDefault();
        setIsOpen(false);
        setIsFiltering(false);
        setQuery('');
      }
    }
  };

  let runningIndex = -1;

  return (
    <div ref={wrapperRef} className={`relative ${isOpen ? 'z-30' : 'z-10'}`}>
      <div className="relative flex items-center">
        {showSearchIcon && (
          <SearchIcon
            className={`w-3.5 h-3.5 pointer-events-none absolute start-3 transition-colors ${
              isOpen ? 'text-[#073B70]' : 'text-[#64748B]'
            }`}
            aria-hidden="true"
          />
        )}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          required={required}
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-invalid={hasError}
          value={value}
          placeholder={placeholder}
          onFocus={handleOpen}
          onClick={handleOpen}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          className={`scout-input ${
            showSearchIcon ? 'ps-9' : ''
          } ${clearable && value ? 'pe-14' : 'pe-9'} ${
            hasError
              ? 'scout-input-error'
              : isOpen
              ? 'bg-white border-[#073B70] ring-2 ring-[#073B70]/14'
              : isValid
              ? 'scout-input-valid'
              : ''
          }`}
        />

        <div className="absolute end-2 flex items-center gap-0.5">
          {clearable && value && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={isAr ? 'مسح الاختيار' : 'Effacer'}
              className="w-6 h-6 rounded-md text-[#64748B] hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
            >
              <CloseIcon className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={isAr ? 'فتح القائمة' : 'Ouvrir la liste'}
            onClick={() => {
              if (isOpen) {
                setIsOpen(false);
                setIsFiltering(false);
                setQuery('');
              } else {
                handleOpen();
                inputRef.current?.focus();
              }
            }}
            className="w-6 h-6 rounded-md text-[#64748B] hover:text-[#073B70] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronDownIcon
              className={`w-4 h-4 transition-transform duration-200 ${
                isOpen ? 'rotate-180 text-[#073B70]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className="scout-dropdown-panel absolute top-[calc(100%+6px)] inset-x-0 z-50 rounded-xl bg-white border border-[#CBD5E1] shadow-[0_14px_34px_rgba(7,59,112,0.14),0_2px_6px_rgba(7,59,112,0.06)] overflow-hidden"
        >
          {/* Custom write-in confirmation row when value isn't in list */}
          {showCustomAction && (
            <button
              type="button"
              onClick={() => handleSelectOption(value.trim())}
              className="w-full text-start px-3.5 py-2.5 bg-[#FFF7F0] hover:bg-[#FEF0E2] border-b border-[#F6C8A5]/70 flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-md bg-[#F47721] text-white flex items-center justify-center shrink-0">
                  <PlusIcon className="w-3.5 h-3.5" />
                </span>
                <span className="min-w-0 truncate text-[12.5px] font-bold text-[#9A3D06]">
                  {customPromptTitle ??
                    (isAr ? 'استخدام القيمة المكتوبة:' : 'Utiliser la saisie :')}{' '}
                  <span className="text-[#073B70] font-extrabold">
                    &ldquo;{value.trim()}&rdquo;
                  </span>
                </span>
              </span>
              <span className="text-[10.5px] font-bold text-[#C4550B] whitespace-nowrap shrink-0">
                {isAr ? 'تأكيد' : 'Valider'}
              </span>
            </button>
          )}

          <div
            ref={listRef}
            className={`${maxMenuHeightClass} overflow-y-auto scout-dropdown-scroll p-1.5`}
          >
            {filteredOptions.length > 0 ? (
              grouped.map((group) => (
                <div key={group.name ?? 'default'} className="mb-1.5 last:mb-0">
                  {group.name && (
                    <div className="px-2.5 py-1.5 text-[10.5px] font-extrabold text-[#64748B] tracking-wide bg-[#F8FAFC] rounded-md mb-1 border border-[#EEF2F6]">
                      {group.name}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {group.items.map((opt) => {
                      runningIndex += 1;
                      const currentIdx = runningIndex;
                      const isSelected =
                        normalizeSearchText(opt.value) === normalizeSearchText(value);
                      const isHighlighted = currentIdx === activeIndex;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          data-opt-index={currentIdx}
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIndex(currentIdx)}
                          onClick={() => handleSelectOption(opt.value)}
                          className={`w-full text-start px-3 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#073B70] text-white'
                              : isHighlighted
                              ? 'bg-[#EEF4FC] text-[#073B70]'
                              : 'text-[#1E293B] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                            <span className="text-[13px] font-bold truncate">
                              {opt.label}
                            </span>
                            {opt.meta && (
                              <span
                                className={`text-[10.5px] font-medium whitespace-nowrap shrink-0 ${
                                  isSelected ? 'text-slate-200' : 'text-[#64748B]'
                                }`}
                              >
                                {opt.meta}
                              </span>
                            )}
                          </div>
                          {isSelected && (
                            <CheckIcon
                              className="w-4 h-4 shrink-0 text-[#FDBA74]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="px-3 py-4 text-center">
                <p className="text-[12.5px] font-bold text-[#334155]">
                  {emptyHint ??
                    (isAr
                      ? 'لا توجد نتيجة مطابقة في القائمة'
                      : 'Aucun résultat dans la liste')}
                </p>
                {allowCustom && (
                  <p className="text-[11.5px] text-[#64748B] mt-1">
                    {isAr
                      ? 'يمكنك إبقاء ما كتبته مباشرة أو الضغط على زر التأكيد أعلاه.'
                      : 'Vous pouvez garder votre saisie directement ou cliquer sur Valider.'}
                  </p>
                )}
              </div>
            )}
          </div>

          {allowCustom && (
            <div className="px-3 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
              <span>
                {isAr
                  ? 'إذا لم تجد خيارك، اكتبه مباشرة في الخانة'
                  : 'Introuvable ? Saisissez-le directement'}
              </span>
              <span className="font-bold text-[#073B70] tabular-nums whitespace-nowrap">
                {filteredOptions.length}{' '}
                {isAr ? 'خيار' : filteredOptions.length > 1 ? 'options' : 'option'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
