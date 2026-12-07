import * as React from 'react';

import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-9 w-full min-w-0 rounded-lg border border-hairline bg-surface-2 px-3.5 py-2 text-sm text-ink outline-none transition-colors placeholder:text-mist disabled:cursor-not-allowed disabled:opacity-50',
        'focus:border-primary focus-visible:ring-2 focus-visible:ring-primary',
        className
      )}
      {...props}
    />
  );
}

export { Input };
