import { Button } from '@react-email/components';
import type * as React from 'react';

interface ButtonLinkProps {
  href: string;
  children: React.ReactNode;
  className?: string;
  variant?: 'primary' | 'ghost';
}

const variantClasses = {
  primary:
    'bg-[#232323] text-white text-sm font-bold px-5 py-3 rounded-md box-border no-underline',
  ghost:
    'text-[#232323] text-sm font-bold no-underline bg-transparent box-border'
};

export function ButtonLink({
  href,
  children,
  className = '',
  variant = 'primary'
}: ButtonLinkProps) {
  return (
    <Button
      href={href}
      className={`${variantClasses[variant]} ${className}`.trim()}
    >
      {children}
    </Button>
  );
}

export default ButtonLink;
