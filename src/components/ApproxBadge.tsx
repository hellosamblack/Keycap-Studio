/** Marks a profile whose dimensions are not confirmed by a reliable source */
export function ApproxBadge() {
  return (
    <span
      className="ml-1 text-[#f5b942] font-semibold cursor-help"
      title="Approximate: some dimensions are not confirmed by a reliable source"
      aria-label="approximate dimensions"
    >
      ≈
    </span>
  );
}
