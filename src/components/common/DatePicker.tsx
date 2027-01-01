/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isToday,
} from 'date-fns';

interface DatePickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (dateStr: string) => void;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  size?: 'sm' | 'md';
  allowClear?: boolean;
}

function parseYmd(val: string): Date | null {
  if (!val) return null;
  const parts = val.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  return isNaN(d.getTime()) ? null : d;
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = 'Select date',
  className = '',
  buttonClassName = '',
  size = 'md',
  allowClear = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; openUp: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseYmd(value);
  const [viewMonth, setViewMonth] = useState<Date>(() => selectedDate || new Date());

  useEffect(() => {
    const parsed = parseYmd(value);
    if (parsed) setViewMonth(parsed);
  }, [value]);

  const updatePos = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popW = Math.min(288, window.innerWidth - 16);
    const popH = 320;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
    const spaceAbove = rect.top - gap - 8;
    const openUp = spaceBelow < popH && spaceAbove > spaceBelow;

    let left = rect.left;
    if (left + popW > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - popW - 8);
    }
    setPos({
      top: openUp ? rect.top - gap : rect.bottom + gap,
      left,
      openUp,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePos();

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleScroll = (e: Event) => {
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      updatePos();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, updatePos]);

  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDayIndex = monthStart.getDay();

  const heightClass = size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs';
  const displayLabel = selectedDate ? format(selectedDate, 'MMM d, yyyy') : placeholder;

  const selectDate = (d: Date) => {
    onChange(toYmd(d));
    setIsOpen(false);
  };

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (!isOpen) updatePos();
          setIsOpen(prev => !prev);
        }}
        className={`w-full flex items-center justify-between gap-2 rounded-xl bg-surface-subtle hover:bg-surface border border-border-subtle text-ink font-semibold transition-all cursor-pointer select-none shadow-xs ${heightClass} ${buttonClassName}`}
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2 truncate min-w-0">
          <CalendarIcon size={13} className="text-ink-muted shrink-0" />
          <span className={`truncate tabular-nums ${selectedDate ? 'text-ink' : 'text-ink-disabled font-normal'}`}>
            {displayLabel}
          </span>
        </div>
        {allowClear && value && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
            onClick={e => {
              e.stopPropagation();
              onChange('');
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation();
                onChange('');
              }
            }}
            className="w-4 h-4 rounded-full hover:bg-active-chip flex items-center justify-center text-ink-muted hover:text-ink shrink-0"
          >
            <X size={11} />
          </span>
        )}
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && pos && (
              <motion.div
                ref={popoverRef}
                initial={{ opacity: 0, y: pos.openUp ? 4 : -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: pos.openUp ? 4 : -4, scale: 0.98 }}
                transition={{ duration: 0.12 }}
                style={{
                  position: 'fixed',
                  top: pos.top,
                  left: pos.left,
                  width: Math.min(288, window.innerWidth - 16),
                  transform: pos.openUp ? 'translateY(-100%)' : undefined,
                }}
                className="z-[100] p-3.5 bg-surface border border-border-subtle rounded-2xl shadow-2xl text-xs text-ink"
              >
                {/* Quick Presets */}
                <div className="flex items-center gap-1.5 mb-2.5 pb-2.5 border-b border-border-subtle">
                  <button
                    type="button"
                    onClick={() => selectDate(new Date())}
                    className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-active-chip text-[11px] font-semibold text-ink cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => selectDate(addMonths(new Date(), 1))}
                    className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-active-chip text-[11px] font-semibold text-ink cursor-pointer"
                  >
                    +1 Month
                  </button>
                  <button
                    type="button"
                    onClick={() => selectDate(addMonths(new Date(), 12))}
                    className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-active-chip text-[11px] font-semibold text-ink cursor-pointer"
                  >
                    +1 Year
                  </button>
                  {value && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange('');
                        setIsOpen(false);
                      }}
                      className="ml-auto px-2 py-1 rounded-lg text-[11px] font-semibold text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Month Navigation */}
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="font-bold text-xs text-ink">
                    {format(viewMonth, 'MMMM yyyy')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewMonth(subMonths(viewMonth, 1))}
                      className="w-7 h-7 rounded-lg hover:bg-surface-subtle flex items-center justify-center cursor-pointer text-ink-secondary hover:text-ink"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMonth(addMonths(viewMonth, 1))}
                      className="w-7 h-7 rounded-lg hover:bg-surface-subtle flex items-center justify-center cursor-pointer text-ink-secondary hover:text-ink"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>

                {/* Weekdays */}
                <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-ink-muted mb-1">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                    <div key={d} className="py-0.5">
                      {d}
                    </div>
                  ))}
                </div>

                {/* Days */}
                <div className="grid grid-cols-7 gap-1 text-center">
                  {Array.from({ length: startDayIndex }).map((_, i) => (
                    <div key={`empty-${i}`} className="w-8 h-8" />
                  ))}
                  {daysInMonth.map(day => {
                    const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
                    const isCurrentToday = isToday(day);
                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        onClick={() => selectDate(day)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-medium text-xs transition-colors cursor-pointer relative mx-auto ${
                          isSelected
                            ? 'bg-lime text-[#14161A] font-bold shadow-xs'
                            : isCurrentToday
                            ? 'bg-surface-subtle font-bold text-ink'
                            : 'hover:bg-surface-subtle text-ink'
                        }`}
                      >
                        <span>{format(day, 'd')}</span>
                        {isCurrentToday && !isSelected && (
                          <span className="absolute bottom-1 w-1 h-1 rounded-full bg-lime" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
