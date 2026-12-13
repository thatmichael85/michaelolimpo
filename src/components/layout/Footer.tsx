import { getDisplayHostname } from '../../utils/hostname';
import { useIsClient } from '../../utils/useIsClient';

export interface FooterProps {
  hostname?: string;
  year?: number;
}

export function Footer({ hostname, year }: FooterProps) {
  // Host and year depend on where and when the page is opened, so the prerendered footer is empty (008-D5).
  const isClient = useIsClient();
  const displayString = isClient ? getDisplayHostname(hostname, year) : '';

  return (
    <footer className="colophon-text" aria-label="Colophon">
      {displayString}
    </footer>
  );
}
