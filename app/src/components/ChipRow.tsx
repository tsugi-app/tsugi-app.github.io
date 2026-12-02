import { type ReactNode, useEffect, useRef } from 'react';

interface Props {
  label: string;
  className?: string;
  children: ReactNode;
}

// 가로로 넘치는 칩 줄. 더 넘길 칩이 있는 쪽 끝을 흐리게 하고(global.css의 data-fade),
// 고른 칩이 화면 밖에 있으면 보이는 자리로 옮긴다. 링크로 들어와 뒤쪽 동네가 골라져 있을 때를 위해서다.
export function ChipRow({ label, className, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef('');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const start = el.scrollLeft > 1;
      const end = el.scrollLeft < max - 1;
      el.dataset.fade = start && end ? 'both' : start ? 'start' : end ? 'end' : 'none';
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  // 고른 칩이나 칩 구성이 바뀌면(도시를 바꾸면 동네 칩이 통째로 바뀐다) 고른 칩을 찾아 보이게 한다.
  // 그대로면 손대지 않는다. 사용자가 넘겨 둔 자리를 되돌리지 않기 위해서다.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const pressed = el.querySelectorAll<HTMLElement>('[aria-pressed="true"]');
    const chip = pressed[pressed.length - 1];
    const key = `${el.childElementCount}:${chip?.textContent ?? ''}`;
    if (key === shown.current) return;
    shown.current = key;
    if (chip) {
      const gutter = parseFloat(getComputedStyle(el).paddingLeft) || 0;
      const box = el.getBoundingClientRect();
      const c = chip.getBoundingClientRect();
      if (c.left < box.left + gutter) el.scrollLeft += c.left - box.left - gutter;
      else if (c.right > box.right - gutter) el.scrollLeft += c.right - box.right + gutter;
    }
    el.dispatchEvent(new Event('scroll'));
  });

  return (
    <div ref={ref} className={`chip-row${className ? ` ${className}` : ''}`} role="group" aria-label={label}>
      {children}
    </div>
  );
}
