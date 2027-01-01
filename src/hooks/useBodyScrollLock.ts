/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';

let activeLockCount = 0;
let savedScrollY = 0;

interface SavedStyles {
  htmlOverflow: string;
  htmlOverscroll: string;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
  bodyOverflow: string;
  bodyOverscroll: string;
  bodyPaddingRight: string;
}

let savedStyles: SavedStyles | null = null;

function lockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  activeLockCount += 1;
  if (activeLockCount > 1) return;

  const html = document.documentElement;
  const body = document.body;

  savedScrollY = window.scrollY || window.pageYOffset || html.scrollTop || 0;
  const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

  savedStyles = {
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
    bodyOverflow: body.style.overflow,
    bodyOverscroll: body.style.overscrollBehavior,
    bodyPaddingRight: body.style.paddingRight,
  };

  html.setAttribute('data-scroll-locked', 'true');
  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';

  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';

  if (scrollbarWidth > 0) {
    body.style.paddingRight = `${scrollbarWidth}px`;
  }
}

function unlockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (activeLockCount === 0) return;

  activeLockCount -= 1;
  if (activeLockCount > 0) return;

  const html = document.documentElement;
  const body = document.body;

  html.removeAttribute('data-scroll-locked');

  if (savedStyles) {
    html.style.overflow = savedStyles.htmlOverflow;
    html.style.overscrollBehavior = savedStyles.htmlOverscroll;
    body.style.position = savedStyles.bodyPosition;
    body.style.top = savedStyles.bodyTop;
    body.style.left = savedStyles.bodyLeft;
    body.style.right = savedStyles.bodyRight;
    body.style.width = savedStyles.bodyWidth;
    body.style.overflow = savedStyles.bodyOverflow;
    body.style.overscrollBehavior = savedStyles.bodyOverscroll;
    body.style.paddingRight = savedStyles.bodyPaddingRight;
    savedStyles = null;
  }

  window.scrollTo(0, savedScrollY);
}

/**
 * Reference-counted iOS-safe body scroll lock.
 * Prevents background page scrolling on iPhone Safari / PWA and desktop
 * whenever any drawer, modal, bottom sheet, or sidebar is open.
 */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [locked]);
}
