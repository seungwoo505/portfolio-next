export default function ScrollProgress() {
  return (
    <div
      aria-hidden="true"
      className="scroll-progress pointer-events-none fixed top-0 left-0 right-0 h-0.5 bg-teal-600 dark:bg-teal-400 origin-left z-[60]"
      data-scroll-behavior="ignore"
      data-nextjs-scroll-focus-boundary
    />
  );
}
