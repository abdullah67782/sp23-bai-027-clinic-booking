"use client";

export default function ResourcesError() {
  return (
    <div role="alert" className="alert flex flex-wrap items-center justify-between gap-3">
      <span>The clinic slots could not be loaded. The booking service may be offline.</span>
      <button type="button" onClick={() => window.location.reload()} className="btn-quiet">Try again</button>
    </div>
  );
}
