export function ValorantMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 5.2L9.4 14.5H12.2L2 2.5V5.2Z" fill="#FF4655" />
      <path d="M22 5.2L14.6 14.5H11.8L22 2.5V5.2Z" fill="#FF4655" />
      <path d="M12 21.5L6.5 14.5H17.5L12 21.5Z" fill="#ECE8E1" />
    </svg>
  );
}

export function RoleIcon({
  role,
  className = 'h-3 w-3',
}: {
  role: string | null | undefined;
  className?: string;
}) {
  const key = (role ?? '').toLowerCase();

  if (key === 'duelist') {
    return (
      <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
        <path d="M8 1L9.8 6.2L15 8L9.8 9.8L8 15L6.2 9.8L1 8L6.2 6.2L8 1Z" />
      </svg>
    );
  }

  if (key === 'initiator') {
    return (
      <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
        <path d="M8 1.5L10 5.5L14.5 4.5L11.5 8.5L14.5 12.5L9.5 11.5L8 14.5L6.5 11.5L1.5 12.5L4.5 8.5L1.5 4.5L6 5.5L8 1.5Z" />
      </svg>
    );
  }

  if (key === 'controller') {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
        <circle cx="8" cy="8" r="4.8" />
        <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (key === 'sentinel') {
    return (
      <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
        <path d="M8 1.5L13.5 3.8V7.8C13.5 11.2 11.1 13.7 8 14.7C4.9 13.7 2.5 11.2 2.5 7.8V3.8L8 1.5Z" />
      </svg>
    );
  }

  return null;
}

export function SpikeIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 1L10.5 6H5.5L8 1ZM3.5 7.5H12.5L14 11.5L8 15L2 11.5L3.5 7.5Z" />
    </svg>
  );
}
