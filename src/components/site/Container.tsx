// Adapted from the licensed Tailwind Plus Spotlight TypeScript template.
import { forwardRef } from 'react';
export const Container = forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<'div'>>(
  function Container({ children, ...props }, ref) {
    return <div ref={ref} {...props}><div className="site-container">{children}</div></div>;
  },
);
