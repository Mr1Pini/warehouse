import { memo } from "react";

export interface LogoMarkProps {
  size?: number;
}

export const LogoMark = memo(function LogoMark({ size = 36 }: LogoMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <rect width="48" height="48" rx="12" className="fill-tapioca" />
      <path d="M28.5 3.5 25 15" strokeWidth="3" strokeLinecap="round" className="stroke-sidebar-text" />
      <path d="M12.5 15.5 13.4 8.2 18.6 12.2Z M35.5 15.5 34.6 8.2 29.4 12.2Z" className="fill-tiger" />
      <path d="M13.9 12.6 14.3 10 16.2 11.5Z M34.1 12.6 33.7 10 31.8 11.5Z" className="fill-sugar" />
      <path d="M11 17a13 7.5 0 0 1 26 0Z" className="fill-tiger" />
      <rect x="9" y="16.5" width="30" height="4" rx="2" className="fill-sidebar-text" />
      <path d="M11 22h26l-2.6 19.6a2.6 2.6 0 0 1-2.6 2.3H16.2a2.6 2.6 0 0 1-2.6-2.3Z" className="fill-tiger" />
      <path
        d="M11.3 24.4 20.5 26.6 11.8 28.9Z M12.3 31.6 18.6 33 12.8 35Z M36.7 24.4 27.5 26.6 36.2 28.9Z M35.7 31.6 29.4 33 35.2 35Z M21.6 22 24 25.6 26.4 22Z"
        className="fill-tapioca"
      />
      <circle cx="19.4" cy="39.6" r="2" className="fill-tapioca" />
      <circle cx="24" cy="40.4" r="2" className="fill-tapioca" />
      <circle cx="28.6" cy="39.6" r="2" className="fill-tapioca" />
    </svg>
  );
});
