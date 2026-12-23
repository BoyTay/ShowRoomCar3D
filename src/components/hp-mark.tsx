/** The Hiếu Phan mark: an H and a P that share a stem. Same shape as app/icon.svg. */
export function HpMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 277 250" aria-hidden="true" className={className}>
      <path d="M0 0h38v122h80V0h38v250h-38v-90H38v90H0z" fill="currentColor" />
      <path
        d="M137 19h59a61.5 61.5 0 0 1 0 123h-59"
        fill="none"
        stroke="currentColor"
        strokeWidth="38"
      />
    </svg>
  );
}
