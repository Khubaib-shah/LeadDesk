/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useEffect, useLayoutEffect, RefObject } from 'react';

export type FloatingPlacement = 'bottom' | 'top' | 'center';

export interface FloatingPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: FloatingPlacement;
}

export interface UseFloatingPositionOptions {
  isOpen: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  floatingRef: RefObject<HTMLElement | null>;
  /** Desired popover width in px when matchTriggerWidth is false */
  preferredWidth?: number;
  /** Minimum popover width in px */
  minWidth?: number;
  /** Match trigger element width (e.g. for Select menus) */
  matchTriggerWidth?: boolean;
  /** Initial height estimate before DOM measurement */
  estimatedHeight: number;
  /** Hard upper cap on popover height */
  maxHeight?: number;
  /**
   * Minimum space needed above or below trigger to stay anchored.
   * If neither side has this much room, falls back to centering in the visible viewport.
   */
  minAnchorHeight?: number;
  /** Gap between trigger and floating popover */
  gap?: number;
  /** Minimum padding from viewport edges */
  margin?: number;
  /** Allow automatic center fallback when neither top nor bottom fits comfortably */
  allowCenterFallback?: boolean;
  /** Extra dependencies that can change the popover's intrinsic height (e.g., calendar month) */
  deps?: ReadonlyArray<unknown>;
}

function readSafeAreaInsets() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
  const style = window.getComputedStyle(document.documentElement);
  const parsePx = (prop: string) => {
    const val = parseFloat(style.getPropertyValue(prop));
    return Number.isFinite(val) && val > 0 ? val : 0;
  };
  return {
    top: parsePx('--safe-area-top'),
    bottom: parsePx('--safe-area-bottom'),
    left: parsePx('--safe-area-left'),
    right: parsePx('--safe-area-right'),
  };
}

/**
 * Collision-aware viewport positioning (like Floating UI / tooltips) for
 * Select dropdowns, filters, DatePickers, and DateTimePickers.
 *
 * - Prefers opening below trigger when space allows
 * - Automatically flips above trigger when bottom space is tight
 * - Falls back to centering inside the safe visible viewport when neither
 *   side fits (e.g., tall calendars on mobile or when the iOS keyboard is open)
 * - Uses exact `top` / `left` coordinates (never `translateY(-100%)`) so
 *   Framer Motion animations never overwrite vertical positioning
 * - Respects iPhone Dynamic Island / Home Bar safe-area insets and `visualViewport`
 */
export function useFloatingPosition({
  isOpen,
  triggerRef,
  floatingRef,
  preferredWidth,
  minWidth = 150,
  matchTriggerWidth = false,
  estimatedHeight,
  maxHeight: maxAllowedHeight = 360,
  minAnchorHeight = 160,
  gap = 6,
  margin = 10,
  allowCenterFallback = true,
  deps = [],
}: UseFloatingPositionOptions): {
  position: FloatingPosition | null;
  recalculate: () => void;
} {
  const [position, setPosition] = useState<FloatingPosition | null>(null);

  const recalculate = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;

    const rect = trigger.getBoundingClientRect();
    const safe = readSafeAreaInsets();
    const vv = window.visualViewport;

    // Visible viewport bounds (handles iOS keyboard + Dynamic Island + Home indicator)
    const vvTop = vv ? vv.offsetTop : 0;
    const vvLeft = vv ? vv.offsetLeft : 0;
    const vvHeight = vv ? vv.height : window.innerHeight;
    const vvWidth = vv ? vv.width : window.innerWidth;

    const vpTop = vvTop + safe.top + margin;
    const vpBottom = vvTop + vvHeight - safe.bottom - margin;
    const vpLeft = vvLeft + safe.left + margin;
    const vpRight = vvLeft + vvWidth - safe.right - margin;

    const availableVpHeight = Math.max(120, vpBottom - vpTop);
    const availableVpWidth = Math.max(140, vpRight - vpLeft);

    // Compute horizontal width
    const desiredW = matchTriggerWidth
      ? Math.max(rect.width, minWidth)
      : Math.max(preferredWidth ?? rect.width, minWidth);
    const width = Math.min(desiredW, availableVpWidth);

    // Measure actual floating element height if mounted; otherwise use estimate
    const floatingEl = floatingRef.current;
    const measuredHeight = floatingEl
      ? Math.min(floatingEl.scrollHeight || floatingEl.offsetHeight || estimatedHeight, maxAllowedHeight)
      : Math.min(estimatedHeight, maxAllowedHeight);
    const effectiveHeight = Math.min(Math.max(48, measuredHeight), availableVpHeight);

    // Available space below and above trigger inside safe viewport
    const spaceBelow = vpBottom - (rect.bottom + gap);
    const spaceAbove = rect.top - gap - vpTop;

    let placement: FloatingPlacement = 'bottom';
    let top: number;
    let left: number;
    let computedMaxHeight = Math.min(maxAllowedHeight, availableVpHeight);

    // Horizontal default: align with trigger's left edge, then clamp inside safe viewport
    left = rect.left;
    if (left + width > vpRight) {
      left = Math.max(vpLeft, vpRight - width);
    }
    if (left < vpLeft) {
      left = vpLeft;
    }

    if (spaceBelow >= effectiveHeight) {
      // 1. Fits completely below trigger
      placement = 'bottom';
      top = rect.bottom + gap;
      computedMaxHeight = Math.min(maxAllowedHeight, Math.floor(spaceBelow));
    } else if (spaceAbove >= effectiveHeight) {
      // 2. Fits completely above trigger
      placement = 'top';
      top = rect.top - gap - effectiveHeight;
      computedMaxHeight = Math.min(maxAllowedHeight, Math.floor(spaceAbove));
    } else {
      const bestSideSpace = Math.max(spaceBelow, spaceAbove);
      const preferAbove = spaceAbove > spaceBelow;

      if (!allowCenterFallback || bestSideSpace >= Math.min(minAnchorHeight, availableVpHeight * 0.65)) {
        // 3. Anchor on whichever side has more space, constrained so it scrolls cleanly inside viewport
        const clampedMaxH = Math.max(120, Math.min(maxAllowedHeight, Math.floor(bestSideSpace)));
        const renderHeight = Math.min(effectiveHeight, clampedMaxH);

        if (preferAbove) {
          placement = 'top';
          top = rect.top - gap - renderHeight;
          computedMaxHeight = clampedMaxH;
        } else {
          placement = 'bottom';
          top = rect.bottom + gap;
          computedMaxHeight = clampedMaxH;
        }
      } else {
        // 4. Neither top nor bottom has enough room -> center cleanly inside visible viewport
        placement = 'center';
        computedMaxHeight = Math.min(maxAllowedHeight, Math.floor(availableVpHeight));
        const renderHeight = Math.min(effectiveHeight, computedMaxHeight);
        top = vpTop + Math.max(0, (availableVpHeight - renderHeight) / 2);
        left = vpLeft + Math.max(0, (availableVpWidth - width) / 2);
      }
    }

    // Final hard clamp: 100% impossible to overflow above, below, left, or right of screen
    const finalRenderHeight = Math.min(effectiveHeight, computedMaxHeight);
    if (top + finalRenderHeight > vpBottom) {
      top = Math.max(vpTop, vpBottom - finalRenderHeight);
    }
    if (top < vpTop) {
      top = vpTop;
    }
    computedMaxHeight = Math.max(120, Math.min(computedMaxHeight, Math.floor(vpBottom - top)));

    if (left + width > vpRight) {
      left = Math.max(vpLeft, vpRight - width);
    }
    if (left < vpLeft) {
      left = vpLeft;
    }

    setPosition({
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(width),
      maxHeight: Math.round(computedMaxHeight),
      placement,
    });
  }, [
    triggerRef,
    floatingRef,
    preferredWidth,
    minWidth,
    matchTriggerWidth,
    estimatedHeight,
    maxAllowedHeight,
    minAnchorHeight,
    gap,
    margin,
    allowCenterFallback,
  ]);

  // Measure immediately when opened or when height-affecting deps change
  useLayoutEffect(() => {
    if (!isOpen) {
      setPosition(null);
      return;
    }
    if (typeof document !== 'undefined') {
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
        active.blur();
      }
    }
    recalculate();
    const rafId = window.requestAnimationFrame(() => {
      recalculate();
    });
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, recalculate, ...deps]);

  const hasPosition = position !== null;

  // Re-measure when floating content resizes or viewport/scroll changes
  useEffect(() => {
    if (!isOpen) return;

    const handleScroll = (e: Event) => {
      if (floatingRef.current && e.target instanceof Node && floatingRef.current.contains(e.target)) {
        return;
      }
      recalculate();
    };

    window.addEventListener('resize', recalculate);
    window.addEventListener('scroll', handleScroll, true);

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', recalculate);
      vv.addEventListener('scroll', recalculate);
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && floatingRef.current) {
      ro = new ResizeObserver(() => {
        recalculate();
      });
      ro.observe(floatingRef.current);
    }

    return () => {
      window.removeEventListener('resize', recalculate);
      window.removeEventListener('scroll', handleScroll, true);
      if (vv) {
        vv.removeEventListener('resize', recalculate);
        vv.removeEventListener('scroll', recalculate);
      }
      if (ro) ro.disconnect();
    };
  }, [isOpen, hasPosition, recalculate, floatingRef]);

  return { position, recalculate };
}
