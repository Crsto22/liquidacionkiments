"use client";

import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from "react";
import {
  Toaster,
  usePromiseToast,
  type PromiseToaster,
  type SimpleToastOptions,
  type ToastLines,
  type ToastOptions,
  type ToastTask,
} from "@/components/ui/promise-toast";

type ToastApi = {
  success: (lines: ToastLines, options?: SimpleToastOptions) => number;
  error: (lines: ToastLines, options?: SimpleToastOptions) => number;
  warning: (lines: ToastLines, options?: SimpleToastOptions) => number;
  info: (lines: ToastLines, options?: SimpleToastOptions) => number;
  loading: (lines: ToastLines, options?: SimpleToastOptions) => number;
  promise: <T>(
    task: Promise<T>,
    options: {
      loading: string;
      description?: string;
      success: ToastLines | ((value: T) => ToastLines);
      error: ToastLines | ((error: unknown) => ToastLines);
    },
  ) => number;
  show: <T>(task: ToastTask<T>, options: ToastOptions<T>) => number;
  dismiss: (id?: number) => void;
};

type ToastFunction = ToastApi &
  ((lines: ToastLines, options?: SimpleToastOptions) => number);

const ToastContext = createContext<PromiseToaster | null>(null);
let globalToast: PromiseToaster | null = null;
let pendingCalls: Array<(toaster: PromiseToaster) => number> = [];

function callToast(callback: (toaster: PromiseToaster) => number): number {
  if (globalToast) return callback(globalToast);
  pendingCalls.push(callback);
  return 0;
}

export const toast = Object.assign(
  (lines: ToastLines, options?: SimpleToastOptions) =>
    callToast((toaster) => toaster.info(lines, options)),
  {
    success: (lines: ToastLines, options?: SimpleToastOptions) =>
      callToast((toaster) => toaster.success(lines, options)),
    error: (lines: ToastLines, options?: SimpleToastOptions) =>
      callToast((toaster) => toaster.error(lines, options)),
    warning: (lines: ToastLines, options?: SimpleToastOptions) =>
      callToast((toaster) => toaster.warning(lines, options)),
    info: (lines: ToastLines, options?: SimpleToastOptions) =>
      callToast((toaster) => toaster.info(lines, options)),
    loading: (lines: ToastLines, options?: SimpleToastOptions) =>
      callToast((toaster) => toaster.loading(lines, options)),
    promise: <T,>(
      task: Promise<T>,
      options: {
        loading: string;
        description?: string;
        success: ToastLines | ((value: T) => ToastLines);
        error: ToastLines | ((error: unknown) => ToastLines);
      },
    ) => callToast((toaster) => toaster.promise(task, options)),
    show: <T,>(task: ToastTask<T>, options: ToastOptions<T>) =>
      callToast((toaster) => toaster.show(task, options)),
    dismiss: (id?: number) => {
      callToast((toaster) => {
        toaster.dismiss(id);
        return 0;
      });
    },
  },
) as ToastFunction;

export function ToastProvider({ children }: { children: ReactNode }) {
  const toaster = usePromiseToast();

  useEffect(() => {
    globalToast = toaster;
    const queued = pendingCalls;
    pendingCalls = [];

    for (const callback of queued) {
      callback(toaster);
    }

    return () => {
      if (globalToast === toaster) globalToast = null;
    };
  }, [toaster]);

  return (
    <ToastContext.Provider value={toaster}>
      {children}
      <div className="pointer-events-none fixed left-1/2 top-2 z-[100] w-[356px] max-w-[calc(100vw-2rem)] -translate-x-1/2">
        <Toaster
          className="pointer-events-auto"
          position="top"
          toaster={toaster}
        />
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast debe usarse dentro de <ToastProvider>");
  }

  return context;
}
