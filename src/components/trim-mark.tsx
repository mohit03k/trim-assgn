export function TrimMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 6h23l-6 6H5V6Zm7 8h7v12h-7V14Z" />
    </svg>
  );
}
