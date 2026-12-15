"use client";

import { useState } from "react";

type ErrorBoundaryProps = {
  /** Error detail string to display */
  errorDetail: string;
  /** Unique error ID (from API error) */
  errorId: string;
  /** Retry callback */
  onRetry: () => void;
};

export function ErrorBoundary({ errorDetail, errorId, onRetry }: ErrorBoundaryProps) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 max-w-md mx-auto">
      <div className="grid gap-4">
        <p role="alert" className="text-sm text-destructive">
          {errorDetail}
        </p>
        <div className="flex items-center gap-2 mt-3">
          <span className="text-xs text-muted-foreground">Error ID:</span>
          <span
            className="monospace bg-muted p-1 rounded text-sm"
            title={errorId}
          >
            {errorId}
          </span>
        </div>
        <button
          onClick={onRetry}
          className="mt-4 w-full rounded-xl border border-border bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition"
        >
          Retry
        </button>
      </div>
    </div>
  );
}