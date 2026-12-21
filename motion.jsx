import React, { useEffect, useRef } from "react";
import { ArrowUp } from "lucide-react";

const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
const ease = "cubic-bezier(.18,.8,.21,1)";
export const scrollBehavior = () => (motion.matches ? "smooth" : "instant");

// Only animate entering elements. The default DOM state always remains visible.
const entrances = new WeakMap();
const observer =
  typeof IntersectionObserver === "function"
    ? new IntersectionObserver(
        (entries) => {
          const rows = new Map();
          for (const {
            target,
            isIntersecting,
            boundingClientRect: rect,
          } of entries) {
            if (!isIntersecting) continue;
            observer.unobserve(target);
            if (
              !motion.matches ||
              target.matches(":focus-within") ||
              !target.animate
            )
              continue;
            const row = Math.round(rect.top);
            const column = rows.get(row) || 0;
            rows.set(row, column + 1);
            const animation = target.animate(
              [
                { opacity: 0.15, transform: "translateY(23px)" },
                { opacity: 1, transform: "translateY(0)" },
              ],
              {
                duration: 430,
                delay: Math.min(2, column) * 62,
                easing: ease,
                fill: "backwards",
              },
            );
            entrances.set(target, animation);
          }
        },
        { threshold: 0 },
      )
    : null;

export function reveal(node) {
  if (!node || !observer || !motion.matches) return;
  observer.observe(node);
  function settle() {
    observer.unobserve(node);
    entrances.get(node)?.cancel();
    entrances.delete(node);
  }
  node.addEventListener("focusin", settle);
  return () => {
    node.removeEventListener("focusin", settle);
    settle();
  };
}

export function pressCard(event) {
  if (
    !motion.matches ||
    event.button !== 0 ||
    event.pointerType === "touch" ||
    event.target.closest(".icon")
  )
    return;
  const card = event.currentTarget;
  if (!card.animate) return;
  const rect = card.getBoundingClientRect();
  const x = event.clientX - rect.left,
    y = event.clientY - rect.top;
  const radius = Math.hypot(
    Math.max(x, rect.width - x),
    Math.max(y, rect.height - y),
  );
  card.animate(
    [
      { clipPath: "circle(0px at " + x + "px " + y + "px)", opacity: 1 },
      {
        clipPath: "circle(" + radius + "px at " + x + "px " + y + "px)",
        opacity: 0,
      },
    ],
    { duration: 490, easing: "ease-out", pseudoElement: "::before" },
  );
}

export function ScrollTop() {
  const button = useRef(null),
    arc = useRef(null);
  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const range = document.documentElement.scrollHeight - innerHeight;
      const progress =
        range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
      button.current.classList.toggle(
        "shown",
        scrollY > Math.min(innerHeight * 0.7, 540),
      );
      arc.current.style.strokeDashoffset = String(100 - progress * 100);
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resize = new ResizeObserver(queue);
    resize.observe(document.body);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    update();
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <button
      type="button"
      ref={button}
      className="scroll-top"
      aria-label="Back to top"
      title="Back to top"
      onClick={() => {
        document.querySelector("header .brand")?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: scrollBehavior() });
      }}
    >
      <svg
        aria-hidden="true"
        className="progress-ring"
        viewBox="0 0 48 48"
        fill="none"
      >
        <circle cx="24" cy="24" r="22.5" stroke="#ede9e9" strokeWidth="2" />
        <circle
          ref={arc}
          cx="24"
          cy="24"
          r="22.5"
          pathLength="100"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeDasharray="100"
          strokeLinecap="round"
        />
      </svg>
      <ArrowUp size={20} />
    </button>
  );
}
