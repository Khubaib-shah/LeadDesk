/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Check,
} from 'lucide-react';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isToday,
  addDays,
  setHours,
  setMinutes,
} from 'date-fns';
import { CustomSelect } from './Select';
import { useFloatingPosition } from '../../hooks/useFloatingPosition';

interface DateTimePickerProps {
  value?: string; // ISO string
  onChange: (isoString: string) => void;
  className?: string;
  placeholder?: string;
}

const HOURS = Array.from({ length: 12 }, (_, i) => {
  const h = i + 1;
  return { value: String(h), label: h < 10 ? `0${h}` : String(h) };
});

const MINUTES = [0, 15, 30, 45].map(m => ({
  value: String(m),
  label: m < 10 ? `0${m}` : String(m),
}));

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  value,
  onChange,
  className = '',
  placeholder = 'Pick date & time',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const initialDate = value ? new Date(value) : addDays(new Date(), 1);
  const [currentMonth, setCurrentMonth] = useState(initialDate);
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);

  // Time state
  const rawHours = selectedDate.getHours();
  const [hour12, setHour12] = useState(rawHours % 12 === 0 ? 12 : rawHours % 12);
  const [minute, setMinute] = useState(selectedDate.getMinutes() >= 30 ? 30 : 0);
  const [period, setPeriod] = useState<'AM' | 'PM'>(rawHours >= 12 ? 'PM' : 'AM');

  useEffect(() => {
    if (value) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        setSelectedDate(d);
        setCurrentMonth(d);
        const h = d.getHours();
        setHour12(h % 12 === 0 ? 12 : h % 12);
        const closestMin = [0, 15, 30, 45].reduce((prev, curr) =>
          Math.abs(curr - d.getMinutes()) < Math.abs(prev - d.getMinutes()) ? curr : prev
        );
        setMinute(closestMin);
        setPeriod(h >= 12 ? 'PM' : 'AM');
      }
    }
  }, [value]);

  const { position: pos } = useFloatingPosition({
    isOpen,
    triggerRef,
    floatingRef: popoverRef,
    preferredWidth: 310,
    minWidth: 280,
    estimatedHeight: 424,
    maxHeight: 480,
    minAnchorHeight: 385,
    gap: 6,
    margin: 10,
    allowCenterFallback: true,
    deps: [currentMonth.getMonth(), currentMonth.getFullYear()],
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      // Keep open when clicking inside portal sub-dropdowns (hour/minute CustomSelect)
      const el = target as HTMLElement;
      if (el?.closest?.('[data-floating-popover="true"]')) return;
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

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDayIndex = monthStart.getDay();

  const applyDateTime = (newDate: Date, h12: number, min: number, ampm: 'AM' | 'PM') => {
    let hour24 = h12 % 12;
    if (ampm === 'PM') hour24 += 12;
    const finalDate = setMinutes(setHours(newDate, hour24), min);
    setSelectedDate(finalDate);
    onChange(finalDate.toISOString());
  };

  const handleSelectDay = (day: Date) => {
    applyDateTime(day, hour12, minute, period);
  };

  const handleApplyPreset = (daysOffset: number) => {
    const target = addDays(new Date(), daysOffset);
    applyDateTime(target, 10, 0, 'AM');
    setHour12(10);
    setMinute(0);
    setPeriod('AM');
    setIsOpen(false);
  };

  const formattedDisplay = value
    ? format(new Date(value), 'EEE, MMM d · h:mm a')
    : placeholder;

  return (
    <div className={`relative ${className}`}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className="w-full h-10 px-3 rounded-xl bg-surface-subtle hover:bg-surface border border-border-subtle text-ink font-semibold text-xs flex items-center justify-between transition-all cursor-pointer select-none shadow-xs"
      >
        <div className="flex items-center gap-2 truncate">
          <CalendarIcon size={14} className="text-ink-secondary shrink-0" />
          <span className="truncate">{formattedDisplay}</span>
        </div>
        <span className="text-[10px] text-ink-muted uppercase font-bold shrink-0">Edit</span>
      </button>

      {/* Collision-aware Portal Popover Custom Calendar */}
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
                    className="fixed inset-0 z-[89] bg-black/30 backdrop-blur-[1px] touch-none"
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
                  className="z-[90] overflow-y-auto ios-scroll-area p-4 bg-surface border border-border-subtle rounded-2xl shadow-2xl text-xs text-ink"
                >
                  {/* Quick Preset Buttons */}
                  <div className="flex items-center gap-1 mb-3 pb-3 border-b border-border-subtle overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(1)}
                      className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-active-chip text-[11px] font-semibold text-ink cursor-pointer shrink-0"
                    >
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(3)}
                      className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-active-chip text-[11px] font-semibold text-ink cursor-pointer shrink-0"
                    >
                      +3 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(7)}
                      className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-active-chip text-[11px] font-semibold text-ink cursor-pointer shrink-0"
                    >
                      +1 Week
                    </button>
                  </div>

                  {/* Calendar Month Navigation Header */}
                  <div className="flex items-center justify-between mb-3 px-1">
                    <span className="font-bold text-sm text-ink">
                      {format(currentMonth, 'MMMM yyyy')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                        className="w-7 h-7 rounded-lg hover:bg-surface-subtle flex items-center justify-center cursor-pointer text-ink-secondary hover:text-ink"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                        className="w-7 h-7 rounded-lg hover:bg-surface-subtle flex items-center justify-center cursor-pointer text-ink-secondary hover:text-ink"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Day of Week Labels */}
                  <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-ink-muted mb-1">
                    {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                      <div key={d} className="py-1">
                        {d}
                      </div>
                    ))}
                  </div>

                  {/* Days Grid */}
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {Array.from({ length: startDayIndex }).map((_, i) => (
                      <div key={`empty-${i}`} className="w-8 h-8" />
                    ))}

                    {daysInMonth.map(day => {
                      const isSelected = isSameDay(day, selectedDate);
                      const isCurrentToday = isToday(day);

                      return (
                        <button
                          key={day.toISOString()}
                          type="button"
                          onClick={() => handleSelectDay(day)}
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

                  {/* Time Selector Bar (Styled CustomSelect — Zero Native Selects) */}
                  <div className="mt-4 pt-3 border-t border-border-subtle flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-1 shrink-0">
                      <Clock size={13} className="text-ink-secondary" />
                      <span className="font-semibold text-ink-muted text-[11px]">Time:</span>
                    </div>

                    <div className="flex items-center gap-1 font-bold">
                      <CustomSelect
                        size="sm"
                        value={String(hour12)}
                        onChange={val => {
                          const h = parseInt(val, 10);
                          setHour12(h);
                          applyDateTime(selectedDate, h, minute, period);
                        }}
                        options={HOURS}
                        className="w-16"
                        buttonClassName="h-8 px-2"
                      />
                      <span>:</span>
                      <CustomSelect
                        size="sm"
                        value={String(minute)}
                        onChange={val => {
                          const m = parseInt(val, 10);
                          setMinute(m);
                          applyDateTime(selectedDate, hour12, m, period);
                        }}
                        options={MINUTES}
                        className="w-16"
                        buttonClassName="h-8 px-2"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextPeriod = period === 'AM' ? 'PM' : 'AM';
                          setPeriod(nextPeriod);
                          applyDateTime(selectedDate, hour12, minute, nextPeriod);
                        }}
                        className="ml-0.5 h-8 px-2.5 rounded-xl bg-active-chip text-ink text-xs font-bold cursor-pointer"
                      >
                        {period}
                      </button>
                    </div>
                  </div>

                  {/* Done CTA */}
                  <div className="mt-3 pt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="w-full h-9 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <Check size={14} strokeWidth={2.8} />
                      <span>Confirm Date &amp; Time</span>
                    </button>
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
