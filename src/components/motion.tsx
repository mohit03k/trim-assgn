"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

export function TextReveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const block = ref.current;
    if (!block) return;
    block.classList.remove("is-shown");
    void block.offsetHeight;
    block.classList.add("is-shown");
  }, []);
  return (
    <div ref={ref} className={`t-stagger is-shown ${className}`}>
      {children}
    </div>
  );
}

export function PanelReveal({
  children,
  panelRef,
  instant = false,
  className = "",
}: {
  children: ReactNode;
  panelRef?: RefObject<HTMLElement | null>;
  instant?: boolean;
  className?: string;
}) {
  const localRef = useRef<HTMLElement>(null);
  const ref = panelRef ?? localRef;
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel || instant) return;
    panel.dataset.open = "false";
    void panel.offsetHeight;
    panel.dataset.open = "true";
  }, [instant, ref]);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Workload comparison"
      data-open="true"
      data-motion={instant ? "instant" : undefined}
      className={`t-panel-slide outline-none ${className}`}
    >
      {children}
    </section>
  );
}

export function Accordion({
  title,
  children,
  className = "",
  defaultOpen = false,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [instant, setInstant] = useState(false);
  const id = useId();
  return (
    <div
      className={`t-acc ${className}`}
      data-open={String(open)}
      data-motion={instant ? "instant" : undefined}
    >
      <button
        type="button"
        id={`${id}-trigger`}
        className="t-acc-head flex min-h-14 w-full items-center justify-between gap-4 text-left font-semibold"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={(event) => {
          setInstant(event.detail === 0);
          setOpen(!open);
        }}
      >
        <span>{title}</span>
        <span className="t-acc-chevron shrink-0" aria-hidden="true">
          <svg
            width="20"
            height="20"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M4 6.5L8 10.5L12 6.5" />
          </svg>
        </span>
      </button>
      <div
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-trigger`}
        aria-hidden={!open}
        inert={!open}
        className="t-acc-panel"
      >
        <div className="t-acc-panel-inner">
          <div className="pb-5">{children}</div>
        </div>
      </div>
    </div>
  );
}
