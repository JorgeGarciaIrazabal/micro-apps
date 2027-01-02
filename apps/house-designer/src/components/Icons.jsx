import React from 'react';

function Svg({ size = 18, className = '', children, viewBox = '0 0 24 24', ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function LogoIcon({ size = 22, className = '', ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="3" width="18" height="18" rx="4.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3 10.5H13.5V21" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M13.5 14H21" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="8.25" cy="6.75" r="1.25" fill="currentColor" />
    </svg>
  );
}

export function SelectIcon(props) {
  return (
    <Svg {...props}>
      <path d="M5 4l6.2 15.5 2.1-5.8 5.8-2.1L5 4z" />
    </Svg>
  );
}

export function RoomIcon(props) {
  return (
    <Svg {...props}>
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <path d="M4 12h7v8" />
      <path d="M14 4v5h6" />
    </Svg>
  );
}

export function WallIcon(props) {
  return (
    <Svg {...props}>
      <path d="M4 18L18 4" strokeWidth="2.5" />
      <circle cx="4.5" cy="17.5" r="2" fill="currentColor" />
      <circle cx="17.5" cy="4.5" r="2" fill="currentColor" />
    </Svg>
  );
}

export function DoorIcon(props) {
  return (
    <Svg {...props}>
      <path d="M5 20V5" strokeWidth="2" />
      <path d="M5 20h14" strokeDasharray="2 2.5" />
      <path d="M5 5l11.5 11.5" />
      <path d="M19 20a14 14 0 0 0-2.5-8" />
    </Svg>
  );
}

export function WindowIcon(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="6" width="18" height="12" rx="1.5" />
      <line x1="12" y1="6" x2="12" y2="18" />
      <line x1="3" y1="12" x2="21" y2="12" />
    </Svg>
  );
}

export function CatalogIcon(props) {
  return (
    <Svg {...props}>
      <path d="M4 12a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5H4v-5z" />
      <path d="M6 10V7.5A2.5 2.5 0 0 1 8.5 5h7A2.5 2.5 0 0 1 18 7.5V10" />
      <path d="M6 17v2M18 17v2" />
    </Svg>
  );
}

export function UndoIcon(props) {
  return (
    <Svg {...props}>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Svg>
  );
}

export function RedoIcon(props) {
  return (
    <Svg {...props}>
      <path d="M15 14l5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </Svg>
  );
}

export function GridIcon(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="3" y1="15" x2="21" y2="15" />
    </Svg>
  );
}

export function SnapIcon(props) {
  return (
    <Svg {...props}>
      <path d="M6 4v7a6 6 0 0 0 12 0V4" />
      <line x1="6" y1="8" x2="9" y2="8" />
      <line x1="15" y1="8" x2="18" y2="8" />
      <circle cx="12" cy="11" r="1.25" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function DimensionsIcon(props) {
  return (
    <Svg {...props}>
      <path d="M3 12h18" />
      <path d="M3 8v8M21 8v8" />
      <path d="M6 9l-3 3 3 3M18 9l3 3-3 3" />
    </Svg>
  );
}

export function SunIcon(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </Svg>
  );
}

export function MoonIcon(props) {
  return (
    <Svg {...props}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </Svg>
  );
}

export function HelpIcon(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.25a2.5 2.5 0 0 1 4.9.75c0 1.6-2.4 2.15-2.4 3.5" />
      <circle cx="12" cy="17" r="0.8" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function TemplateIcon(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="8" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
    </Svg>
  );
}

export function FileIcon(props) {
  return (
    <Svg {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <polyline points="14 3 14 8 19 8" />
    </Svg>
  );
}

export function LayersIcon(props) {
  return (
    <Svg {...props}>
      <polygon points="12 3 2 8.5 12 14 22 8.5 12 3" />
      <polyline points="2 13 12 18.5 22 13" />
      <polyline points="2 17.5 12 22 22 17.5" />
    </Svg>
  );
}

export function FitIcon(props) {
  return (
    <Svg {...props}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
    </Svg>
  );
}

export function TrashIcon(props) {
  return (
    <Svg {...props}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </Svg>
  );
}

export function CopyIcon(props) {
  return (
    <Svg {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </Svg>
  );
}

export function RotateIcon(props) {
  return (
    <Svg {...props}>
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <polyline points="21 3 21 9 15 9" />
    </Svg>
  );
}

export function FlipIcon(props) {
  return (
    <Svg {...props}>
      <line x1="12" y1="3" x2="12" y2="21" strokeDasharray="2 2" />
      <polygon points="8 7 3 12 8 17 8 7" />
      <polygon points="16 7 21 12 16 17 16 7" />
    </Svg>
  );
}

export function CloseIcon(props) {
  return (
    <Svg {...props}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </Svg>
  );
}

export function ChevronIcon({ direction = 'down', ...props }) {
  const rotation = {
    down: 0,
    up: 180,
    left: 90,
    right: -90,
  }[direction] || 0;
  return (
    <Svg style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }} {...props}>
      <polyline points="6 9 12 15 18 9" />
    </Svg>
  );
}

export function PlusIcon(props) {
  return (
    <Svg {...props}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </Svg>
  );
}

export function MinusIcon(props) {
  return (
    <Svg {...props}>
      <line x1="5" y1="12" x2="19" y2="12" />
    </Svg>
  );
}

export function DownloadIcon(props) {
  return (
    <Svg {...props}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </Svg>
  );
}

export function UploadIcon(props) {
  return (
    <Svg {...props}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </Svg>
  );
}

export function SplitIcon(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="12" y1="4" x2="12" y2="20" />
    </Svg>
  );
}

export function CubeIcon(props) {
  return (
    <Svg {...props}>
      <path d="M12 2.5l8 4.5v10l-8 4.5-8-4.5V7l8-4.5z" />
      <path d="M12 12l8-5M12 12v9.5M12 12L4 7" />
    </Svg>
  );
}

export function PlanIcon(props) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 11h8v9M15 4v6h6" />
    </Svg>
  );
}

export function EyeIcon(props) {
  return (
    <Svg {...props}>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
      <circle cx="12" cy="12" r="2.5" />
    </Svg>
  );
}

export function SearchIcon(props) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.2" y2="16.2" />
    </Svg>
  );
}

export function CheckIcon(props) {
  return (
    <Svg {...props}>
      <polyline points="20 6 9 17 4 12" />
    </Svg>
  );
}

export function SlidersIcon(props) {
  return (
    <Svg {...props}>
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="17" x2="20" y2="17" />
      <circle cx="9" cy="7" r="2" fill="currentColor" />
      <circle cx="15" cy="17" r="2" fill="currentColor" />
    </Svg>
  );
}

export function ArrowRightIcon(props) {
  return (
    <Svg {...props}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </Svg>
  );
}

export function WalkIcon(props) {
  return (
    <Svg {...props}>
      <circle cx="13" cy="4.5" r="2" />
      <path d="M10 9.5l3-1.5 2.5 2.5 3 .5" />
      <path d="M12.5 8l-1.5 5.5 3.5 3.5 1 4.5" />
      <path d="M11 13.5L8.5 17l-2 4.5" />
    </Svg>
  );
}
