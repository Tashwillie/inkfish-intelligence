export function SkeletonList() {
  return (
    <div className="flex min-h-[230px] flex-col justify-center gap-3.5" role="status">
      <span className="sr-only">Loading</span>
      {["one", "two", "three", "four"].map((row) => (
        <div key={row} className="flex items-center gap-3" aria-hidden="true">
          <span className="size-7 shrink-0 rounded-full bg-ink-steel-100" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="block h-3 w-[70%] bg-ink-steel-100" />
            <span className="block h-3 w-[40%] bg-ink-steel-100" />
          </span>
        </div>
      ))}
    </div>
  );
}
