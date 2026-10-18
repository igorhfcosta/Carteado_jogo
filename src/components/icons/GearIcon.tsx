type GearIconProps = {
  size?: number;
};

export function GearIcon({ size = 26 }: GearIconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M20.1 13.4a8.6 8.6 0 0 0 0-2.8l-2.05-.45a6.5 6.5 0 0 0-.72-1.73l1.13-1.77a8.9 8.9 0 0 0-2-2l-1.77 1.13a6.5 6.5 0 0 0-1.73-.72L12.5 3a8.6 8.6 0 0 0-2.8 0l-.45 2.05a6.5 6.5 0 0 0-1.73.72L5.75 4.65a8.9 8.9 0 0 0-2 2l1.13 1.77a6.5 6.5 0 0 0-.72 1.73L2.1 10.6a8.6 8.6 0 0 0 0 2.8l2.05.45c.17.62.42 1.2.72 1.73l-1.13 1.77a8.9 8.9 0 0 0 2 2l1.77-1.13c.53.3 1.11.55 1.73.72L9.7 21a8.6 8.6 0 0 0 2.8 0l.45-2.05c.62-.17 1.2-.42 1.73-.72l1.77 1.13a8.9 8.9 0 0 0 2-2l-1.13-1.77c.3-.53.55-1.11.72-1.73l2.05-.45Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}
