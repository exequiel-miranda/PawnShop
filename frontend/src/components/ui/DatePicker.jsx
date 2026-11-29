import React, { useState, useEffect, useRef } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X, Clock } from 'lucide-react';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const DAYS_OF_WEEK = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

export const DatePicker = ({
  name,
  value = '',
  onChange,
  placeholder = 'DD/MM/AAAA',
  required = false,
  disabled = false,
  className = '',
  min,
  max,
  minYear = 1920,
  maxYear,
  defaultViewYear,
  defaultViewMonth,
  allowClear = true,
  quickShortcuts = true
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const popoverRef = useRef(null);

  // Normalize initial view date
  const parseDate = (val) => {
    if (!val) return null;
    const parts = String(val).split(' ')[0].split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
        return new Date(year, month, day);
      }
    }
    return null;
  };

  const currentDateObj = parseDate(value);
  const minDateObj = parseDate(min);
  const maxDateObj = parseDate(max);
  const today = new Date();
  const currentYear = today.getFullYear();

  const effectiveMinYear = minYear !== undefined 
    ? minYear 
    : (minDateObj ? minDateObj.getFullYear() : 1920);

  const effectiveMaxYear = maxYear !== undefined 
    ? maxYear 
    : (maxDateObj && maxDateObj.getFullYear() > currentYear ? maxDateObj.getFullYear() : currentYear + 5);

  const initialYear = currentDateObj 
    ? currentDateObj.getFullYear() 
    : (defaultViewYear !== undefined 
        ? defaultViewYear 
        : (effectiveMaxYear < currentYear ? effectiveMaxYear : currentYear));

  const initialMonth = currentDateObj 
    ? currentDateObj.getMonth() 
    : (defaultViewMonth !== undefined ? defaultViewMonth : today.getMonth());

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);

  // Update view when external value changes
  useEffect(() => {
    if (value) {
      const parsed = parseDate(value);
      if (parsed) {
        setViewYear(parsed.getFullYear());
        setViewMonth(parsed.getMonth());
      }
    } else if (defaultViewYear !== undefined) {
      setViewYear(defaultViewYear);
      if (defaultViewMonth !== undefined) setViewMonth(defaultViewMonth);
    }
  }, [value, defaultViewYear, defaultViewMonth]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        containerRef.current && 
        !containerRef.current.contains(e.target) &&
        popoverRef.current && 
        !popoverRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  // Generate years range: dynamically encompass min, max, viewYear, and existing value
  const startYear = Math.min(effectiveMinYear, viewYear, currentDateObj ? currentDateObj.getFullYear() : effectiveMinYear);
  const endYear = Math.max(effectiveMaxYear, viewYear, currentDateObj ? currentDateObj.getFullYear() : effectiveMaxYear);
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  const formatOutput = (year, month, day) => {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  };

  const emitChange = (newVal) => {
    if (onChange) {
      // Emulate standard input change event for 100% compatibility with existing form handlers
      onChange({
        target: {
          name: name || '',
          value: newVal
        }
      });
    }
  };

  const inputRef = useRef(null);
  const isUserTypingRef = useRef(false);

  // Helper to format ISO YYYY-MM-DD to display DD/MM/YYYY
  const isoToDisplay = (isoStr) => {
    if (!isoStr) return '';
    const date = parseDate(isoStr);
    if (!date) return isoStr;
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const [textInput, setTextInput] = useState(() => isoToDisplay(value));

  // Sync external value changes into textInput only when not actively typing
  useEffect(() => {
    if (!isUserTypingRef.current) {
      setTextInput(isoToDisplay(value));
    }
  }, [value]);

  // Auto-format digits with pleca as user types (DD/MM/AAAA)
  const formatAsPlecaDate = (input, prevInput) => {
    // Only allow digits and '/'
    let clean = input.replace(/[^\d/]/g, '').slice(0, 10);
    const isDeleting = prevInput && input.length < prevInput.length;

    if (!isDeleting) {
      const digitsOnly = clean.replace(/\D/g, '');
      if (clean.indexOf('/') === -1 && digitsOnly.length > 2) {
        if (digitsOnly.length <= 4) {
          clean = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
        } else {
          clean = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}/${digitsOnly.slice(4, 8)}`;
        }
      } else {
        // Auto-insert pleca when typing consecutive digits
        if (/^\d{2}$/.test(clean)) {
          clean = clean + '/';
        } else if (/^\d{2}\/\d{2}$/.test(clean)) {
          clean = clean + '/';
        } else if (/^\d{8}$/.test(clean)) {
          clean = `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4)}`;
        }
      }
    }
    // Prevent consecutive slashes
    clean = clean.replace(/\/+/g, '/');
    return clean;
  };

  // Strictly parse DD/MM/AAAA (día / mes / año separado por pleca)
  const parseUserInput = (input) => {
    if (!input) return null;
    const clean = input.trim();
    if (!clean) return null;

    // Split strictly by pleca '/'
    const parts = clean.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      let y = parseInt(parts[2], 10);

      // Support 2-digit years if typed (e.g. 85 -> 1985, 24 -> 2024)
      if (parts[2].length === 2 && !isNaN(y)) {
        y = y < 50 ? 2000 + y : 1900 + y;
      }

      if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
        if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          const testDate = new Date(y, m - 1, d);
          if (testDate.getFullYear() === y && testDate.getMonth() === m - 1 && testDate.getDate() === d) {
            const formattedIso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const formattedDisplay = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
            return { year: y, month: m - 1, day: d, formattedIso, formattedDisplay };
          }
        }
      }
    }

    return null;
  };

  const handleTextChange = (e) => {
    // Convert any '-' or '.' into pleca '/' immediately
    const raw = e.target.value.replace(/[-.]/g, '/');
    const formatted = formatAsPlecaDate(raw, textInput);
    isUserTypingRef.current = true;
    setTextInput(formatted);

    if (!formatted.trim()) {
      emitChange('');
      return;
    }

    const parsed = parseUserInput(formatted);
    if (parsed) {
      const testDate = new Date(parsed.year, parsed.month, parsed.day);
      if (minDateObj) {
        const minStart = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate());
        if (testDate < minStart) return;
      }
      if (maxDateObj) {
        const maxEnd = new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate());
        if (testDate > maxEnd) return;
      }

      emitChange(parsed.formattedIso);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  };

  const handleTextBlur = () => {
    isUserTypingRef.current = false;
    if (!textInput.trim()) {
      setTextInput('');
      emitChange('');
      return;
    }

    const parsed = parseUserInput(textInput);
    if (parsed) {
      const testDate = new Date(parsed.year, parsed.month, parsed.day);
      let isValidBounds = true;
      if (minDateObj) {
        const minStart = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate());
        if (testDate < minStart) isValidBounds = false;
      }
      if (maxDateObj) {
        const maxEnd = new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate());
        if (testDate > maxEnd) isValidBounds = false;
      }

      if (isValidBounds) {
        setTextInput(parsed.formattedDisplay);
        emitChange(parsed.formattedIso);
        setViewYear(parsed.year);
        setViewMonth(parsed.month);
        return;
      }
    }

    // If invalid or out of bounds on blur, revert to current valid value
    setTextInput(isoToDisplay(value));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleTextBlur();
      setIsOpen(false);
    } else if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault();
      setIsOpen(true);
    }
  };

  const handleSelectDay = (day) => {
    const cellDate = new Date(viewYear, viewMonth, day);
    if (minDateObj) {
      const minStart = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate());
      if (cellDate < minStart) return;
    }
    if (maxDateObj) {
      const maxEnd = new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate());
      if (cellDate > maxEnd) return;
    }
    const formatted = formatOutput(viewYear, viewMonth, day);
    isUserTypingRef.current = false;
    setTextInput(isoToDisplay(formatted));
    emitChange(formatted);
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    isUserTypingRef.current = false;
    setTextInput('');
    emitChange('');
  };

  const isPrevDisabled = 
    (viewYear <= startYear && viewMonth === 0) ||
    (minDateObj && new Date(viewYear, viewMonth, 1) <= new Date(minDateObj.getFullYear(), minDateObj.getMonth(), 1));

  const isNextDisabled = 
    (viewYear >= endYear && viewMonth === 11) ||
    (maxDateObj && new Date(viewYear, viewMonth, 1) >= new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), 1));

  const handlePrevMonth = (e) => {
    e.stopPropagation();
    if (isPrevDisabled) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = (e) => {
    e.stopPropagation();
    if (isNextDisabled) return;
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleSetToday = () => {
    if (maxDateObj && today > new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate())) return;
    if (minDateObj && today < new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate())) return;
    const formatted = formatOutput(today.getFullYear(), today.getMonth(), today.getDate());
    isUserTypingRef.current = false;
    setTextInput(isoToDisplay(formatted));
    emitChange(formatted);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setIsOpen(false);
  };

  const handleAddDays = (days) => {
    const base = currentDateObj || today;
    const target = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
    if (maxDateObj && target > new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate())) return;
    if (minDateObj && target < new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate())) return;
    const formatted = formatOutput(target.getFullYear(), target.getMonth(), target.getDate());
    isUserTypingRef.current = false;
    setTextInput(isoToDisplay(formatted));
    emitChange(formatted);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    setIsOpen(false);
  };

  // Calendar matrix calculation
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const calendarDays = [];

  // Previous month trailing days
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    calendarDays.push({
      day: daysInPrevMonth - i,
      monthOffset: -1,
      isCurrentMonth: false,
      isDisabled: true
    });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const isSelected = 
      currentDateObj && 
      currentDateObj.getFullYear() === viewYear && 
      currentDateObj.getMonth() === viewMonth && 
      currentDateObj.getDate() === d;

    const isToday = 
      today.getFullYear() === viewYear && 
      today.getMonth() === viewMonth && 
      today.getDate() === d;

    const cellDate = new Date(viewYear, viewMonth, d);
    let isDisabled = false;
    if (minDateObj) {
      const minStart = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate());
      if (cellDate < minStart) isDisabled = true;
    }
    if (maxDateObj) {
      const maxEnd = new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate());
      if (cellDate > maxEnd) isDisabled = true;
    }

    calendarDays.push({
      day: d,
      monthOffset: 0,
      isCurrentMonth: true,
      isSelected,
      isToday,
      isDisabled
    });
  }

  // Next month leading days to complete grid (42 cells: 6 rows)
  const remainingCells = 42 - calendarDays.length;
  for (let d = 1; d <= remainingCells; d++) {
    calendarDays.push({
      day: d,
      monthOffset: 1,
      isCurrentMonth: false
    });
  }

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Real writable input container */}
      <div className="relative w-full flex items-center">
        <input
          ref={inputRef}
          type="text"
          name={name}
          value={textInput}
          onChange={handleTextChange}
          onBlur={handleTextBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || 'DD/MM/AAAA'}
          maxLength={10}
          disabled={disabled}
          required={required}
          autoComplete="off"
          className={`w-full py-[0.6rem] pl-4 pr-18 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans ${
            isOpen
              ? 'border-(--accent) bg-(--bg-surface) shadow-[0_0_0_3px_rgba(5,150,105,0.1)]'
              : 'hover:border-[#cbd5e1] focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]'
          } ${disabled ? 'bg-(--bg-muted) text-(--text-muted) cursor-not-allowed opacity-70' : ''} ${className}`}
        />

        <div className="absolute right-3 flex items-center gap-1 text-(--text-muted)">
          {textInput && allowClear && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-full hover:bg-slate-200/70 hover:text-slate-800 transition cursor-pointer border-none bg-transparent flex items-center justify-center"
              title="Limpiar fecha"
            >
              <X size={13} />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => !disabled && setIsOpen(!isOpen)}
            className="p-1.5 rounded-full hover:bg-slate-200/70 hover:text-slate-800 transition cursor-pointer border-none bg-transparent flex items-center justify-center"
            title={isOpen ? "Cerrar calendario" : "Abrir calendario"}
          >
            <CalendarIcon size={16} className={isOpen ? 'text-(--accent)' : 'text-(--text-muted)'} />
          </button>
        </div>
      </div>

      {/* Calendar Popover */}
      {isOpen && (
        <div
          ref={popoverRef}
          className="absolute left-0 mt-2 z-500 bg-white rounded-2xl border border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.15)] p-4 w-[310px] animate-[fadeIn_0.15s_ease]"
          style={{ maxWidth: '95vw' }}
        >
          {/* Header with Month & Year Selectors */}
          <div className="flex items-center justify-between gap-1 mb-3 pb-2.5 border-b border-slate-100">
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={isPrevDisabled}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition border-none bg-transparent ${
                isPrevDisabled ? 'opacity-30 cursor-not-allowed text-slate-300' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer'
              }`}
              title="Mes anterior"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex items-center gap-1.5 font-bold text-xs">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
                className="py-1 px-2 bg-slate-100/70 border border-slate-200 rounded-lg font-bold text-slate-800 outline-none cursor-pointer hover:bg-slate-100 transition"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx}>{m}</option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
                className="py-1 px-2 bg-slate-100/70 border border-slate-200 rounded-lg font-bold text-slate-800 outline-none cursor-pointer hover:bg-slate-100 transition"
              >
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              disabled={isNextDisabled}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition border-none bg-transparent ${
                isNextDisabled ? 'opacity-30 cursor-not-allowed text-slate-300' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer'
              }`}
              title="Mes siguiente"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAYS_OF_WEEK.map((day) => (
              <span key={day} className="text-[0.68rem] font-extrabold text-slate-400 uppercase py-1">
                {day}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarDays.map((item, idx) => {
              const { day, isCurrentMonth, isSelected, isToday } = item;

              if (!isCurrentMonth) {
                return (
                  <span
                    key={idx}
                    className="w-8 h-8 flex items-center justify-center text-xs text-slate-300 pointer-events-none select-none"
                  >
                    {day}
                  </span>
                );
              }

              const { isDisabled } = item;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => !isDisabled && handleSelectDay(day)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-100 border-none ${
                    isDisabled
                      ? 'opacity-25 cursor-not-allowed text-slate-300 pointer-events-none'
                      : isSelected
                        ? 'bg-emerald-600 text-white font-extrabold shadow-sm scale-105 cursor-pointer'
                        : isToday
                          ? 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-300 hover:bg-emerald-100 cursor-pointer'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts Bar */}
          {quickShortcuts && (
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[0.7rem] font-bold">
              <div className="flex items-center gap-1.5">
                {(!maxDateObj || today <= new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate())) &&
                 (!minDateObj || today >= new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate())) && (
                  <button
                    type="button"
                    onClick={handleSetToday}
                    className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition border border-emerald-200/60 cursor-pointer"
                  >
                    Hoy
                  </button>
                )}
                {(!maxDateObj || new Date(today.getTime() + 30 * 86400000) <= new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), maxDateObj.getDate())) && (
                  <button
                    type="button"
                    onClick={() => handleAddDays(30)}
                    className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 transition border border-slate-200 cursor-pointer"
                    title="Añadir 30 días a partir de la fecha seleccionada"
                  >
                    +30 días
                  </button>
                )}
              </div>

              {value && allowClear && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-slate-400 hover:text-rose-600 transition cursor-pointer border-none bg-transparent ml-auto"
                >
                  Limpiar
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
