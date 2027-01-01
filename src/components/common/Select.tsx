/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Check } from 'lucide-react';
import { useFloatingPosition } from '../../hooks/useFloatingPosition';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface CustomSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  className = '',
  buttonClassName = '',
  size = 'md',
  disabled = false,
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(o => o.value === value);
  const estimatedHeight = Math.min(264, Math.max(52, options.length * 42 + 12));

  const { position: menuPos } = useFloatingPosition({
    isOpen,
    triggerRef,
    floatingRef: menuRef,
    matchTriggerWidth: true,
    minWidth: 160,
    estimatedHeight,
    maxHeight: 264,
    minAnchorHeight: 148,
    gap: 6,
    margin: 10,
    allowCenterFallback: true,
    deps: [options.length],
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const heightClass = size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs';

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setIsOpen(prev => !prev);
        }}
        className={`w-full flex items-center justify-between gap-2 rounded-xl bg-surface-subtle hover:bg-surface border border-border-subtle text-ink font-semibold transition-all cursor-pointer select-none shadow-xs disabled:opacity-50 disabled:cursor-not-allowed ${heightClass} ${buttonClassName}`}
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2 truncate min-w-0">
          {selectedOption?.icon}
          <span className="truncate">{selectedOption?.label || placeholder}</span>
        </div>
        <ChevronDown
          size={14}
          className={`text-ink-secondary transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Collision-aware Portal Dropdown Menu (flips top/bottom or centers cleanly when viewport space is tight) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && menuPos && (
              <>
                {menuPos.placement === 'center' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    onClick={() => setIsOpen(false)}
                    className="fixed inset-0 z-[99] bg-black/25 backdrop-blur-[1px] touch-none"
                    aria-hidden="true"
                  />
                )}
                <motion.div
                  ref={menuRef}
                  data-floating-popover="true"
                  initial={{
                    opacity: 0,
                    y: menuPos.placement === 'top' ? 6 : menuPos.placement === 'bottom' ? -6 : 0,
                    scale: 0.97,
                  }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    y: menuPos.placement === 'top' ? 6 : menuPos.placement === 'bottom' ? -6 : 0,
                    scale: 0.97,
                  }}
                  transition={{ duration: 0.12 }}
                  style={{
                    position: 'fixed',
                    top: menuPos.top,
                    left: menuPos.left,
                    width: menuPos.width,
                    maxHeight: menuPos.maxHeight,
                  }}
                  className="z-[100] overflow-y-auto ios-scroll-area p-1 bg-surface border border-border-subtle rounded-xl shadow-2xl text-xs text-ink"
                >
                  {options.map(option => {
                    const isSelected = option.value === value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          onChange(option.value);
                          setIsOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2.5 sm:py-2 rounded-lg font-medium transition-colors text-left cursor-pointer ${
                          isSelected
                            ? 'bg-active-chip text-ink font-bold'
                            : 'hover:bg-surface-subtle text-ink-secondary hover:text-ink'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate min-w-0">
                          {option.icon}
                          <span className="truncate">{option.label}</span>
                        </div>
                        {isSelected && (
                          <Check size={14} strokeWidth={2.5} className="text-ink shrink-0 ml-1.5" />
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
