/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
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
import { useFloatingPosition } from '../../hooks/useFloatingPosition';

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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseYmd(value);
  const [viewMonth, setViewMonth] = useState<Date>(() => selectedDate || new Date());

  useEffect(() => {
    const parsed = parseYmd(value);
    if (parsed) setViewMonth(parsed);
  }, [value]);

  const { position: pos } = useFloatingPosition({
    isOpen,
    triggerRef,
    floatingRef: popoverRef,
    preferredWidth: 292,
    minWidth: 260,
    estimatedHeight: 336,
    maxHeight: 390,
    minAnchorHeight: 310,
    gap: 6,
    margin: 10,
    allowCenterFallback: true,
    deps: [viewMonth.getMonth(), viewMonth.getFullYear(), Boolean(value)],
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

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
        onClick={() => setIsOpen(prev => !prev)}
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
              <>
                {pos.placement === 'center' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    onClick={() => setIsOpen(false)}
                    className="fixed inset-0 z-[99] bg-black/30 backdrop-blur-[1px] touch-none"
                    aria-hidden="true"
                  />
                )}
                <motion.div
                  ref={popoverRef}
                  data-floating-popover="true"
                  initial={{
                    opacity: 0,
                    y: pos.placement === 'top' ? 6 : pos.placement === 'bottom' ? -6 : 0,
                    scale: 0.97,
                  }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    y: pos.placement === 'top' ? 6 : pos.placement === 'bottom' ? -6 : 0,
                    scale: 0.97,
                  }}
                  transition={{ duration: 0.12 }}
                  style={{
                    position: 'fixed',
                    top: pos.top,
                    left: pos.left,
                    width: pos.width,
                    maxHeight: pos.maxHeight,
                  }}
                  className="z-[100] overflow-y-auto ios-scroll-area p-3.5 bg-surface border border-border-subtle rounded-2xl shadow-2xl text-xs text-ink"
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
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
