import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { pullState } from "@/lib/pull-refresh";
import { cn } from "@/lib/utils";

/** True when the touch began inside something that is itself scrolled, or inside an overlay. */
function blocked(target: EventTarget | null) {
  let el = target instanceof Element ? target : null;
  if (el?.closest('[role="dialog"], .fixed')) return true;
  for (; el && el !== document.body; el = el.parentElement) if (el.scrollTop > 0) return true;
  return false;
}

/** سحب الشاشة لتحت من أعلى الصفحة يحدّث الصفحة، مثل أغلب المواقع. */
export function PullToRefresh() {
  const [distance, setDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pulled = useRef(0);
  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      start.current = touch && e.touches.length === 1 && window.scrollY <= 0 && !blocked(e.target)
        ? { x: touch.clientX, y: touch.clientY }
        : null;
    };
    const onMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!start.current || !touch) return;
      const dy = touch.clientY - start.current.y;
      const dx = Math.abs(touch.clientX - start.current.x);
      // سحب جانبي أو نزول بالصفحة: مو سحب تحديث
      if (window.scrollY > 0 || (pulled.current === 0 && dx > dy)) { start.current = null; pulled.current = 0; setDistance(0); return; }
      pulled.current = Math.max(0, dy);
      setDistance(pulled.current);
    };
    const onEnd = () => {
      if (!start.current) return;
      start.current = null;
      const ready = pullState(pulled.current).ready;
      pulled.current = 0;
      if (ready) { setRefreshing(true); window.location.reload(); }
      else setDistance(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);
  const { offset, ready } = pullState(distance);
  if (!refreshing && offset === 0) return null;
  return (
    <div data-testid="pull-refresh" data-ready={ready || refreshing ? "true" : "false"} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center" style={{ transform: `translateY(${refreshing ? 56 : offset - 28}px)` }}>
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-full border bg-surface shadow-lg transition-colors", ready || refreshing ? "border-primary text-primary" : "border-border text-muted-foreground")}>
        <RefreshCw className={cn("h-5 w-5", refreshing && "animate-spin")} style={refreshing ? undefined : { transform: `rotate(${distance * 3}deg)` }} />
      </span>
    </div>
  );
}
