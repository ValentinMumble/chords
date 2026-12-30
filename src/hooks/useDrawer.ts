import {useCallback, useEffect, useRef, type RefObject} from 'react';

/** As in style.css: on wider screens a dialog stays in the middle, and only closes. */
const PHONE = '(max-width: 600px)';
/** Let go further than this share of its height, or faster than this in px per ms, and it closes. */
const CLOSE_SHARE = 0.3;
const CLOSE_SPEED = 0.3;
/** A quick flick still has to be one, not a tap that slipped. */
const FLICK_MIN = 24;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

export const isClosing = (moved: number, speed: number, height: number) =>
  moved > height * CLOSE_SHARE || (moved > FLICK_MIN && speed > CLOSE_SPEED);

const isPhone = () => window.matchMedia?.(PHONE).matches ?? false;

/** Whether something between the finger and the drawer is scrolled down: a swipe scrolls that back up first. */
function isScrolled(target: Element, drawer: Element) {
  for (let element: Element | null = target; element; element = element.parentElement) {
    if (element.scrollTop > 0) return true;
    if (element === drawer) return false;
  }
  return false;
}

/**
 * A popup that is a drawer on phones: it follows the finger down and closes, like iOS's. From its `.drawer-bar` at any
 * time, from its content once that is at its top. `close` slides it out first, for its button and a tap outside.
 * While `locked` (something typed would be lost) a swipe does nothing.
 */
export function useDrawer(drawerRef: RefObject<HTMLDialogElement | null>, locked: boolean) {
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const slide = useCallback(
    (from: number, closes: boolean) => {
      const drawer = drawerRef.current;
      if (!drawer) return;
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const timing = {duration: still ? 0 : 260, easing: EASE};
      const to = closes ? drawer.offsetHeight : 0;
      place(drawer, to);
      const sliding = drawer.animate(
        [{transform: `translateY(${from}px)`}, {transform: `translateY(${to}px)`}],
        timing,
      );
      sliding.onfinish = () => {
        if (!closes) return;
        drawer.close();
        // The same dialog opens again, back in its place.
        place(drawer, 0);
        drawer.style.animation = '';
      };
    },
    [drawerRef],
  );

  const close = useCallback(() => {
    const drawer = drawerRef.current;
    if (drawer && isPhone()) slide(0, true);
    else drawer?.close();
  }, [drawerRef, slide]);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    let start: {x: number; y: number} | null = null;
    let last = {y: 0, at: 0};
    let dragging = false;
    let moved = 0;
    let speed = 0;

    const onStart = (event: TouchEvent) => {
      const target = event.target as Element;
      const free = target.closest('.drawer-bar') !== null || !isScrolled(target, drawer);
      const touch = event.touches[0];
      const canClose = !lockedRef.current && isPhone();
      start = event.touches.length === 1 && free && canClose ? {x: touch.clientX, y: touch.clientY} : null;
      last = {y: touch.clientY, at: event.timeStamp};
      moved = 0;
      speed = 0;
    };

    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const touch = event.touches[0];
      const down = touch.clientY - start.y;
      // The first move tells: down closes, anything else is the content's own scroll.
      if (!dragging) {
        if (down <= Math.abs(touch.clientX - start.x) || !event.cancelable) {
          start = null;
          return;
        }
        dragging = true;
        // Still sliding up: the finger takes over.
        drawer.style.animation = 'none';
      }
      event.preventDefault();
      // Smoothed, as a finger slows down a little when it lifts.
      speed = (speed + (touch.clientY - last.y) / Math.max(1, event.timeStamp - last.at)) / 2;
      last = {y: touch.clientY, at: event.timeStamp};
      moved = Math.max(0, down);
      place(drawer, moved);
    };

    const onEnd = (event: TouchEvent) => {
      start = null;
      if (!dragging) return;
      dragging = false;
      const held = event.timeStamp - last.at > 100;
      const closes = event.type === 'touchend' && isClosing(moved, held ? 0 : speed, drawer.offsetHeight);
      slide(moved, closes);
    };

    drawer.addEventListener('touchstart', onStart, {passive: true});
    // Not passive: a drawer being dragged must not scroll too.
    drawer.addEventListener('touchmove', onMove, {passive: false});
    drawer.addEventListener('touchend', onEnd);
    drawer.addEventListener('touchcancel', onEnd);
    return () => {
      drawer.removeEventListener('touchstart', onStart);
      drawer.removeEventListener('touchmove', onMove);
      drawer.removeEventListener('touchend', onEnd);
      drawer.removeEventListener('touchcancel', onEnd);
    };
  }, [drawerRef, slide]);

  return close;
}

function place(drawer: HTMLElement, offset: number) {
  drawer.style.transform = offset ? `translateY(${offset}px)` : '';
  // Its ::backdrop reads it.
  drawer.style.setProperty('--drawer-shown', String(offset ? 1 - offset / drawer.offsetHeight : 1));
}
