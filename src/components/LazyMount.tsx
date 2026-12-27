"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Puts its content on the page once the reader is close to it. Until then it keeps the space, so nothing jumps. */
export function LazyMount({ children, minHeight, margin = 400 }: { children: ReactNode; minHeight: number; margin?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (near || !box.current) return;
    const observer = new IntersectionObserver((seen) => seen.some((e) => e.isIntersecting) && setNear(true), { rootMargin: `${margin}px` });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [near, margin]);

  return <div ref={box} style={near ? undefined : { minHeight }}>{near && children}</div>;
}
