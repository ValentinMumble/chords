import {useEffect, useState, type RefObject} from 'react';

// True while a black screen passes under the middle of the phone dock: the dock
// then takes the dark glass, as iOS's own does, or its labels would be dark on
// black in light mode. Asks what is drawn at that point rather than measuring
// every screen: Practice has dozens, and measuring one that is off-screen would
// force it to render.
export function useOverScreen(dock: RefObject<HTMLElement | null>): boolean {
  const [over, setOver] = useState(false);
  // After every render too: the section may have changed with no scroll.
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const bar = dock.current?.getBoundingClientRect();
      if (!bar?.height) return setOver(false);
      const below = document.elementsFromPoint((bar.left + bar.right) / 2, (bar.top + bar.bottom) / 2);
      setOver(below.some(element => element.classList.contains('screen')));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    schedule();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  });
  return over;
}
