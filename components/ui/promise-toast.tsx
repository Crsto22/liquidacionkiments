"use client";

/**
 * KokonutUI Promise Toast
 * Adaptado para Liquidaciones Kiments.
 *
 * @author: @kokonutui
 * @description: Promise Toast
 * @version: 1.1.0
 * @license: MIT
 * @website: https://kokonutui.com
 * @github: https://github.com/kokonut-labs/kokonutui
 */

import {
  AnimatePresence,
  animate,
  MotionConfig,
  motion,
  type MotionValue,
  useMotionValue,
  useTransform,
} from "motion/react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

type Status = "loading" | "success" | "error" | "warning" | "info";

/** A title, or a title and a second line. */
export type ToastLines = string | [string, string];

/** Counted work, shown as "Building 12 of 24 pages" with a filling edge. */
export interface ToastCount {
  total: number;
  unit: string;
  verb: string;
}

export interface ToastOptions<T> {
  loading: string;
  waiting?: string;
  count?: ToastCount;
  success: ToastLines | ((value: T) => ToastLines);
  error: ToastLines | ((error: unknown) => ToastLines);
  undo?: {
    run: () => Promise<unknown>;
    loading?: ToastLines;
    success?: ToastLines;
  };
}

export interface SimpleToastOptions {
  description?: string;
  id?: number;
}

export type ToastTask<T> = (report: (done: number) => void) => Promise<T>;

interface ToastState {
  id: number;
  status: Status;
  title: string;
  body: string;
  attempt: number;
  done?: number;
  undone?: boolean;
  task: ToastTask<unknown>;
  options: ToastOptions<unknown>;
  retryable?: boolean;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const STACK = { type: "spring", stiffness: 380, damping: 34 } as const;
const TOAST_H = 64;
const GAP = 8;
const VISIBLE = 3;
const STAY_MS = 5000;
const split = (lines: ToastLines): [string, string] =>
  typeof lines === "string" ? [lines, ""] : lines;

const withDescription = (
  lines: ToastLines,
  description?: string,
): ToastLines => {
  if (!description) return lines;
  if (typeof lines === "string") return [lines, description];
  return lines;
};

function linesFor<V>(
  lines: ToastLines | ((value: V) => ToastLines),
  value: V,
): [string, string] {
  return split(typeof lines === "function" ? lines(value) : lines);
}

export function usePromiseToast() {
  const [toasts, setToasts] = useState<ToastState[]>([]);
  const nextId = useRef(1);

  const update = useCallback(
    (id: number, patch: Partial<ToastState>) =>
      setToasts((all) =>
        all.map((toast) => (toast.id === id ? { ...toast, ...patch } : toast)),
      ),
    [],
  );

  const dismiss = useCallback(
    (id?: number) =>
      setToasts((all) =>
        id === undefined ? [] : all.filter((toast) => toast.id !== id),
      ),
    [],
  );

  const settle = useCallback(
    (id: number, task: ToastTask<unknown>, options: ToastOptions<unknown>) => {
      task((done) => update(id, { done })).then(
        (value) => {
          const [title, body] = linesFor(options.success, value);
          update(id, { status: "success", title, body, done: undefined });
        },
        (error: unknown) => {
          const [title, body] = linesFor(options.error, error);
          update(id, { status: "error", title, body, done: undefined });
        },
      );
    },
    [update],
  );

  const show = useCallback(
    <T,>(task: ToastTask<T>, options: ToastOptions<T>) => {
      const id = nextId.current++;
      const state: ToastState = {
        id,
        status: "loading",
        title: options.loading,
        body: options.waiting ?? "",
        attempt: 1,
        task: task as ToastTask<unknown>,
        options: options as ToastOptions<unknown>,
        retryable: true,
      };
      setToasts((all) => [...all, state]);
      settle(id, state.task, state.options);
      return id;
    },
    [settle],
  );

  const push = useCallback(
    (status: Status, lines: ToastLines, options?: SimpleToastOptions) => {
      const [title, body] = split(lines);

      if (options?.id !== undefined) {
        update(options.id, {
          status,
          title,
          body,
          retryable: false,
          done: undefined,
        });
        return options.id;
      }

      const id = nextId.current++;
      const state: ToastState = {
        id,
        status,
        title,
        body,
        attempt: 1,
        task: async () => undefined,
        options: { loading: title, success: title, error: title },
        retryable: false,
      };
      setToasts((all) => [...all, state]);
      return id;
    },
    [update],
  );

  const success = useCallback(
    (lines: ToastLines, options?: SimpleToastOptions) =>
      push(
        "success",
        withDescription(lines, options?.description),
        options,
      ),
    [push],
  );

  const error = useCallback(
    (lines: ToastLines, options?: SimpleToastOptions) =>
      push("error", withDescription(lines, options?.description), options),
    [push],
  );

  const warning = useCallback(
    (lines: ToastLines, options?: SimpleToastOptions) =>
      push("warning", withDescription(lines, options?.description), options),
    [push],
  );

  const info = useCallback(
    (lines: ToastLines, options?: SimpleToastOptions) =>
      push("info", withDescription(lines, options?.description), options),
    [push],
  );

  const loading = useCallback(
    (lines: ToastLines, options?: SimpleToastOptions) =>
      push("loading", withDescription(lines, options?.description), options),
    [push],
  );

  const promise = useCallback(
    <T,>(
      task: Promise<T>,
      options: {
        loading: string;
        description?: string;
        success: ToastLines | ((value: T) => ToastLines);
        error: ToastLines | ((error: unknown) => ToastLines);
      },
    ) =>
      show(() => task, {
        loading: options.loading,
        waiting: options.description,
        success: options.success,
        error: options.error,
      }),
    [show],
  );

  const retry = useCallback(
    (toast: ToastState) => {
      update(toast.id, {
        status: "loading",
        title: "Reintentando",
        body: toast.options.waiting ?? "",
        attempt: toast.attempt + 1,
        done: undefined,
      });
      settle(toast.id, toast.task, toast.options);
    },
    [settle, update],
  );

  const undo = useCallback(
    (toast: ToastState) => {
      const back = toast.options.undo;
      if (!back) return;

      const [title, body] = split(back.loading ?? "Revirtiendo");
      update(toast.id, { status: "loading", title, body, undone: true });
      back.run().then(
        () => {
          const [doneTitle, doneBody] = split(back.success ?? "Revertido");
          update(toast.id, {
            status: "success",
            title: doneTitle,
            body: doneBody,
          });
        },
        (failure: unknown) => {
          const [failTitle, failBody] = linesFor(toast.options.error, failure);
          update(toast.id, {
            status: "error",
            title: failTitle,
            body: failBody,
          });
        },
      );
    },
    [update],
  );

  return {
    toasts,
    show,
    dismiss,
    retry,
    undo,
    success,
    error,
    warning,
    info,
    loading,
    promise,
  };
}

export type PromiseToaster = ReturnType<typeof usePromiseToast>;

export function Toaster({
  toaster,
  className,
  position = "bottom",
}: {
  toaster: PromiseToaster;
  className?: string;
  position?: "top" | "bottom";
}) {
  const { toasts, dismiss, retry, undo } = toaster;
  const [expanded, setExpanded] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const ordered = [...toasts].reverse();
  const isTop = position === "top";

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Notificaciones"
        aria-live="polite"
        className={cn("relative", className)}
        data-state={
          toasts.some((toast) => toast.status === "loading") ? "busy" : "idle"
        }
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setExpanded(false);
          }
        }}
        onFocus={() => setExpanded(true)}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setExpanded(true);
        }}
        onPointerLeave={() => setExpanded(false)}
      >
        <ol
          className={cn(
            "absolute inset-x-0",
            isTop ? "top-0" : "bottom-0",
          )}
        >
          <AnimatePresence initial={false}>
            {ordered.map((toast, index) => (
              <ToastItem
                expanded={expanded}
                index={index}
                key={toast.id}
                onDismiss={() => dismiss(toast.id)}
                onRetry={() => retry(toast)}
                onUndo={() => undo(toast)}
                paused={expanded || tabHidden}
                position={position}
                toast={toast}
              />
            ))}
          </AnimatePresence>
        </ol>
      </section>
    </MotionConfig>
  );
}

function ToastItem({
  toast,
  index,
  expanded,
  paused,
  position,
  onDismiss,
  onRetry,
  onUndo,
}: {
  toast: ToastState;
  index: number;
  expanded: boolean;
  paused: boolean;
  position: "top" | "bottom";
  onDismiss: () => void;
  onRetry: () => void;
  onUndo: () => void;
}) {
  const [swiped, setSwiped] = useState(false);
  const life = useMotionValue(1);
  const work = useMotionValue(0);
  const x = useMotionValue(0);
  const fade = useTransform(x, [0, 160], [1, 0]);
  const { count } = toast.options;
  const canUndo = Boolean(toast.options.undo) && !toast.undone;
  const loading = toast.status === "loading";
  const settled = !loading;
  const counted = loading && count !== undefined && toast.done !== undefined;
  const progress =
    count && toast.done !== undefined ? toast.done / count.total : 0;
  const autoDismiss = settled && (toast.status !== "error" || !toast.retryable);
  const dismissRef = useRef(onDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!counted) {
      work.set(0);
      return;
    }
    const controls = animate(work, progress, {
      duration: 0.3,
      ease: "easeOut",
    });
    return () => controls.stop();
  }, [counted, progress, work]);

  useEffect(() => {
    if (!autoDismiss) {
      life.set(1);
      return;
    }
    const controls = animate(life, 0, {
      duration: (life.get() * STAY_MS) / 1000,
      ease: "linear",
      onComplete: () => dismissRef.current(),
    });
    if (paused) controls.pause();
    return () => controls.stop();
  }, [autoDismiss, paused, life]);

  const front = index === 0;
  const hidden = index >= VISIBLE;
  const isTop = position === "top";
  const offset = expanded ? index * (TOAST_H + GAP) : index * 12;
  const y = isTop ? offset : -offset;
  const scale = expanded ? 1 : 1 - index * 0.05;

  return (
    <motion.li
      animate={{ y, scale, opacity: hidden ? 0 : 1 }}
      className={cn(
        "absolute inset-x-0 origin-top touch-pan-y",
        isTop ? "top-0" : "bottom-0",
      )}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0.05, right: 0.9 }}
      exit={
        swiped
          ? { x: "110%", opacity: 0, transition: { duration: 0.2 } }
          : {
              y: y + (isTop ? -10 : 10),
              opacity: 0,
              scale: scale * 0.97,
              transition: { duration: 0.15, ease: EASE_OUT },
            }
      }
      initial={{ y: isTop ? -TOAST_H : TOAST_H, opacity: 0, scale: 1 }}
      onDragEnd={(_, info) => {
        if (info.offset.x > 100 || info.velocity.x > 400) {
          setSwiped(true);
          onDismiss();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onDismiss();
      }}
      style={{
        x,
        zIndex: 100 - index,
        pointerEvents: hidden ? "none" : "auto",
      }}
      transition={STACK}
    >
      <motion.div
        className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-zinc-200 bg-white px-3 shadow-[0_6px_20px_rgba(0,0,0,0.08)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_6px_20px_rgba(0,0,0,0.4)]"
        style={{ height: TOAST_H, opacity: fade }}
      >
        <motion.div
          animate={{ opacity: front || expanded ? 1 : 0 }}
          className="flex min-w-0 flex-1 items-center gap-3"
          initial={false}
          transition={{ duration: 0.2 }}
        >
          <StatusIcon status={toast.status} />
          <div className="relative min-w-0 flex-1">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
                initial={{ opacity: 0, y: 6, filter: "blur(2px)" }}
                key={toast.title}
                transition={{ duration: 0.22, ease: EASE_OUT }}
              >
                <p className="truncate text-[14px] font-medium">
                  {toast.title}
                </p>
                {counted && count ? (
                  <p className="truncate text-[12.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
                    <Counted count={count} work={work} />
                  </p>
                ) : toast.body ? (
                  <p className="truncate text-[12.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
                    {toast.body}
                  </p>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence initial={false} mode="popLayout">
            {toast.retryable && toast.status === "error" && (
              <ActionButton key="retry" onClick={onRetry}>
                Reintentar
              </ActionButton>
            )}
            {toast.status === "success" && canUndo && (
              <ActionButton key="undo" onClick={onUndo}>
                <svg
                  aria-hidden="true"
                  className="-ml-0.5 size-4 -rotate-90"
                  viewBox="0 0 16 16"
                >
                  <circle
                    className="fill-none stroke-zinc-300 dark:stroke-zinc-600"
                    cx={8}
                    cy={8}
                    r={6}
                    strokeWidth={2}
                  />
                  <motion.circle
                    className="fill-none stroke-zinc-900 dark:stroke-zinc-100"
                    cx={8}
                    cy={8}
                    r={6}
                    strokeLinecap="round"
                    strokeWidth={2}
                    style={{ pathLength: life }}
                  />
                </svg>
                Deshacer
              </ActionButton>
            )}
          </AnimatePresence>

          <button
            aria-label="Cerrar notificación"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-400 outline-hidden transition-[opacity,color] duration-150 hover:text-zinc-700 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-zinc-400/50 dark:hover:text-zinc-200 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
            onClick={onDismiss}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={1.8}
              viewBox="0 0 24 24"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </motion.div>

        <AnimatePresence>
          {counted && (
            <motion.span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-zinc-900 dark:bg-zinc-100"
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
              style={{ scaleX: work }}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </motion.li>
  );
}

function Counted({
  work,
  count,
}: {
  work: MotionValue<number>;
  count: ToastCount;
}) {
  const text = useTransform(
    work,
    (value) =>
      `${count.verb} ${Math.round(value * count.total).toLocaleString("es-PE")} de ${count.total.toLocaleString("es-PE")} ${count.unit}`,
  );
  return <motion.span>{text}</motion.span>;
}

function ActionButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <motion.button
      animate={{ opacity: 1, filter: "blur(0px)" }}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-zinc-100 px-3 text-[12.5px] font-medium outline-hidden transition-colors duration-150 hover:bg-zinc-200 focus-visible:ring-2 focus-visible:ring-zinc-400/50 active:bg-zinc-300 dark:bg-zinc-800 dark:active:bg-zinc-600 dark:hover:bg-zinc-700"
      exit={{ opacity: 0, filter: "blur(2px)", transition: { duration: 0.12 } }}
      initial={{ opacity: 0, filter: "blur(2px)" }}
      onClick={onClick}
      transition={{ duration: 0.2, delay: 0.1, ease: EASE_OUT }}
      type="button"
    >
      {children}
    </motion.button>
  );
}

const ICON_TONE: Record<Status, string> = {
  loading: "text-zinc-400 dark:text-zinc-500",
  success: "text-emerald-500",
  error: "text-rose-500",
  warning: "text-amber-500",
  info: "text-sky-500",
};

function StatusIcon({ status }: { status: Status }) {
  const working = status === "loading";

  return (
    <span
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center transition-colors duration-300",
        ICON_TONE[status],
      )}
    >
      <motion.svg
        animate={working ? { rotate: 360 } : { rotate: 0 }}
        aria-hidden="true"
        className="size-8"
        fill="none"
        transition={
          working
            ? {
                duration: 0.9,
                ease: "linear",
                repeat: Number.POSITIVE_INFINITY,
              }
            : { duration: 0 }
        }
        viewBox="0 0 32 32"
      >
        <motion.circle
          animate={{ pathLength: working ? 0.3 : 1 }}
          cx={16}
          cy={16}
          initial={false}
          r={13}
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth={2.5}
          style={{ rotate: -90, transformOrigin: "16px 16px" }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
        />
      </motion.svg>
      <svg
        aria-hidden="true"
        className="absolute inset-0 size-8"
        fill="none"
        viewBox="0 0 32 32"
      >
        <AnimatePresence initial={false}>
          {status === "success" && (
            <motion.path
              animate={{ pathLength: 1 }}
              d="M10.5 16.5l3.6 3.5 7.4-7.6"
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              initial={{ pathLength: 0 }}
              key="check"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
              transition={{ duration: 0.25, delay: 0.2, ease: EASE_OUT }}
            />
          )}
          {(status === "error" || status === "warning") && (
            <motion.path
              animate={{ pathLength: 1 }}
              d="M16 10v7.5M16 21.6v.1"
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              initial={{ pathLength: 0 }}
              key="bang"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={2.5}
              transition={{ duration: 0.2, delay: 0.2, ease: EASE_OUT }}
            />
          )}
          {status === "info" && (
            <motion.path
              animate={{ pathLength: 1 }}
              d="M16 14.5v6M16 10.2v.1"
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              initial={{ pathLength: 0 }}
              key="info"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={2.5}
              transition={{ duration: 0.2, delay: 0.2, ease: EASE_OUT }}
            />
          )}
        </AnimatePresence>
      </svg>
    </span>
  );
}
