import type { SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement> & { strokeWidth?: number | string };

type SvgNode = readonly [tag: 'path' | 'circle' | 'rect' | 'line' | 'ellipse', attrs: Record<string, string>];

function StrokeIcon({
  nodes,
  className = 'w-5 h-5',
  strokeWidth = 2,
  ...props
}: IconProps & { nodes: readonly SvgNode[] }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {nodes.map(([Tag, attrs], idx) => (
        <Tag key={idx} {...attrs} />
      ))}
    </svg>
  );
}

/** Authentic heraldic Scout Fleur-de-lis crest symbol with twin Scout stars & binding collar */
export function ScoutFleurIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true" {...props}>
      {/* Central spearhead petal */}
      <path
        d="M32 6C27.5 14.5 24.4 23.2 25 31c.3 3.9 2.3 6.5 4.6 7.7h4.8c2.3-1.2 4.3-3.8 4.6-7.7.6-7.8-2.5-16.5-7-25Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path d="M32 10.5V37" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />

      {/* Left & right curved heraldic wings */}
      <path
        d="M28.5 38.2C27.4 28.4 19.6 21.8 12.2 25c-4.7 2-5.8 8.6-1.8 13.1 2.8 3.2 7.8 2.5 8.8-1.6.6-2.8-2.4-4-3.9-2.2-.7.8-1.7.3-1.7-1.1 0-2.8 2.8-4.3 5.6-3 3.1 1.4 5.2 5 6.2 8.2"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M35.5 38.2C36.6 28.4 44.4 21.8 51.8 25c4.7 2 5.8 8.6 1.8 13.1-2.8 3.2-7.8 2.5-8.8-1.6-.6-2.8 2.4-4 3.9-2.2.7.8 1.7.3 1.7-1.1 0-2.8-2.8-4.3-5.6-3-3.1 1.4-5.2 5-6.2 8.2"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Five-pointed Scout stars */}
      <path
        d="M16.6 25.3l.7 1.8 1.9.1-1.5 1.2.5 1.9-1.6-1.1-1.6 1.1.5-1.9-1.5-1.2 1.9-.1.7-1.8ZM47.4 25.3l.7 1.8 1.9.1-1.5 1.2.5 1.9-1.6-1.1-1.6 1.1.5-1.9-1.5-1.2 1.9-.1.7-1.8Z"
        fill="currentColor"
      />

      {/* Horizontal binding band */}
      <rect
        x="21.5"
        y="38.6"
        width="21"
        height="4.4"
        rx="2.2"
        fill="currentColor"
        fillOpacity="0.24"
        stroke="currentColor"
        strokeWidth="2"
      />

      {/* Three-pronged base */}
      <path
        d="M29 43.2h6l-1.3 8.2L32 56l-1.7-4.6L29 43.2Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M28.5 43.5c-4.5.1-9.2 2.4-10.3 6.5-.7 2.8 1.6 5.4 4.5 4.6 2.1-.6 2.6-3.1 1.1-4.1-1.2-.8-.7-2.6 1.1-3.3 1.5-.6 2.8-.9 3.9-1.1"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M35.5 43.5c4.5.1 9.2 2.4 10.3 6.5.7 2.8-1.6 5.4-4.5 4.6-2.1-.6-2.6-3.1-1.1-4.1 1.2-.8.7-2.6-1.1-3.3-1.5-.6-2.8-.9-3.9-1.1"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Authentic Scouting Movement Emblem (Fleur-de-lis, 5-pointed Scout stars, rope ring & reef knot) */
export function ScoutMovementEmblem({
  className = 'w-12 h-12',
  title = 'الحركة الكشفية',
  ...props
}: IconProps & { title?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      role="img"
      aria-label={title}
      className={className}
      {...props}
    >
      <title>{title}</title>

      <circle cx="60" cy="60" r="54" stroke="#073B70" strokeWidth="1.2" strokeOpacity="0.18" />
      <path
        d="M60 4V9M60 111V116M4 60H9M111 60H116"
        stroke="#F47721"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />

      <path
        d="M46.5 104.2 A46.5 46.5 0 1 1 73.5 104.2"
        stroke="#073B70"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M46.5 104.2 A46.5 46.5 0 1 1 73.5 104.2"
        stroke="#FFFFFF"
        strokeWidth="1.1"
        strokeDasharray="4.5 5.5"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />

      <g strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M47 104.2C50 100.5 56 100.5 60 104.2C64 107.9 70 107.9 73 104.2"
          stroke="#F47721"
          strokeWidth="3.1"
        />
        <path
          d="M47 104.2C50 107.9 56 107.9 60 104.2C64 100.5 70 100.5 73 104.2"
          stroke="#073B70"
          strokeWidth="3.1"
        />
      </g>

      <g>
        <path
          d="M60 17C53 29 47.5 42 48.2 53.5C48.7 59.5 51.8 63.5 55.2 65.2H60V17Z"
          fill="#073B70"
        />
        <path
          d="M60 17C67 29 72.5 42 71.8 53.5C71.3 59.5 68.2 63.5 64.8 65.2H60V17Z"
          fill="#0A4B8D"
        />
        <path
          d="M60 22.5V63.5"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.9"
        />

        <path
          d="M54.8 64.5C53.2 50 41 39.5 29.5 44.5C22.2 47.7 20.5 58 26.8 65.2C31.2 70.2 39 69 40.5 62.6C41.5 58.2 36.8 56.2 34.4 59.2C33.4 60.5 31.8 59.8 31.8 57.6C31.8 53.2 36.2 50.8 40.6 52.8C45.6 55.1 48.8 60.8 50.4 65.8L54.8 64.5Z"
          fill="#073B70"
        />
        <path
          d="M65.2 64.5C66.8 50 79 39.5 90.5 44.5C97.8 47.7 99.5 58 93.2 65.2C88.8 70.2 81 69 79.5 62.6C78.5 58.2 83.2 56.2 85.6 59.2C86.6 60.5 88.2 59.8 88.2 57.6C88.2 53.2 83.8 50.8 79.4 52.8C74.4 55.1 71.2 60.8 69.6 65.8L65.2 64.5Z"
          fill="#073B70"
        />

        <path
          d="M36.5 43.2L37.8 46.7L41.5 46.9L38.6 49.2L39.6 52.8L36.5 50.7L33.4 52.8L34.4 49.2L31.5 46.9L35.2 46.7Z"
          fill="#F47721"
        />
        <path
          d="M83.5 43.2L84.8 46.7L88.5 46.9L85.6 49.2L86.6 52.8L83.5 50.7L80.4 52.8L81.4 49.2L78.5 46.9L82.2 46.7Z"
          fill="#F47721"
        />

        <path d="M55.2 72.5H64.8L63 85L60 92.2L57 85L55.2 72.5Z" fill="#073B70" />
        <path
          d="M54.6 72.5C47.5 72.5 40 76.2 38.2 82.8C37 87.2 40.5 91.5 45.2 90.2C48.6 89.2 49.5 85.2 47 83.5C45.2 82.3 46 79.4 48.8 78.2C51.2 77.2 53.5 76.6 55.2 76.4L54.6 72.5Z"
          fill="#073B70"
        />
        <path
          d="M65.4 72.5C72.5 72.5 80 76.2 81.8 82.8C83 87.2 79.5 91.5 74.8 90.2C71.4 89.2 70.5 85.2 73 83.5C74.8 82.3 74 79.4 71.2 78.2C68.8 77.2 66.5 76.6 64.8 76.4L65.4 72.5Z"
          fill="#073B70"
        />

        <rect
          x="42"
          y="65.2"
          width="36"
          height="6.4"
          rx="3.2"
          fill="#F47721"
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <circle cx="60" cy="68.4" r="1.7" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

/** Official WhatsApp vector symbol */
export function WhatsAppIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.82 14.08c-.25.7-1.44 1.34-2 1.42-.52.08-1.18.11-1.9-.12-.44-.14-1.01-.33-1.73-.64-3.04-1.31-5.02-4.38-5.17-4.58-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.6-.38.8-.38.2 0 .4 0 .58.01.19.01.44-.07.69.53.25.61.86 2.1.94 2.25.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.39-.45.53-.15.15-.31.31-.13.62.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.66-.08.18-.2.76-.89.96-1.19.2-.3.41-.25.68-.15.28.1 1.77.83 2.07.98.3.15.51.23.58.35.08.13.08.73-.17 1.43Z" />
    </svg>
  );
}

/** Official Facebook vector symbol */
export function FacebookIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.05.28-1.73 1.76-1.73Z" />
    </svg>
  );
}

/** Official Instagram vector symbol */
export function InstagramIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
    </svg>
  );
}

const ICON_NODES = {
  globe: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20' }],
    ['path', { d: 'M2 12h20' }],
  ],
  menu: [
    ['path', { d: 'M4 5h16' }],
    ['path', { d: 'M4 12h16' }],
    ['path', { d: 'M4 19h16' }],
  ],
  x: [
    ['path', { d: 'M18 6 6 18' }],
    ['path', { d: 'm6 6 12 12' }],
  ],
  shieldCheck: [
    ['path', { d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' }],
    ['path', { d: 'm9 12 2 2 4-4' }],
  ],
  shield: [
    ['path', { d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' }],
  ],
  arrowLeft: [
    ['path', { d: 'm12 19-7-7 7-7' }],
    ['path', { d: 'M19 12H5' }],
  ],
  arrowRight: [
    ['path', { d: 'M5 12h14' }],
    ['path', { d: 'm12 5 7 7-7 7' }],
  ],
  users: [
    ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }],
    ['path', { d: 'M16 3.128a4 4 0 0 1 0 7.744' }],
    ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87' }],
    ['circle', { cx: '9', cy: '7', r: '4' }],
  ],
  user: [
    ['path', { d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2' }],
    ['circle', { cx: '12', cy: '7', r: '4' }],
  ],
  userPlus: [
    ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }],
    ['circle', { cx: '9', cy: '7', r: '4' }],
    ['line', { x1: '19', x2: '19', y1: '8', y2: '14' }],
    ['line', { x1: '22', x2: '16', y1: '11', y2: '11' }],
  ],
  calendar: [
    ['path', { d: 'M8 2v4' }],
    ['path', { d: 'M16 2v4' }],
    ['rect', { width: '18', height: '18', x: '3', y: '4', rx: '2' }],
    ['path', { d: 'M3 10h18' }],
  ],
  calendarCheck: [
    ['path', { d: 'M8 2v4' }],
    ['path', { d: 'M16 2v4' }],
    ['rect', { width: '18', height: '18', x: '3', y: '4', rx: '2' }],
    ['path', { d: 'M3 10h18' }],
    ['path', { d: 'm9 16 2 2 4-4' }],
  ],
  tent: [
    ['path', { d: 'M3.5 21 14 3' }],
    ['path', { d: 'M20.5 21 10 3' }],
    ['path', { d: 'M15.5 21 12 15l-3.5 6' }],
    ['path', { d: 'M2 21h20' }],
  ],
  flag: [
    ['path', { d: 'M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528' }],
  ],
  compass: [
    ['path', { d: 'm16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z' }],
    ['circle', { cx: '12', cy: '12', r: '10' }],
  ],
  heartHandshake: [
    ['path', { d: 'M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762' }],
  ],
  award: [
    ['path', { d: 'm15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526' }],
    ['circle', { cx: '12', cy: '8', r: '6' }],
  ],
  search: [
    ['path', { d: 'm21 21-4.34-4.34' }],
    ['circle', { cx: '11', cy: '11', r: '8' }],
  ],
  mapPin: [
    ['path', { d: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0' }],
    ['circle', { cx: '12', cy: '10', r: '3' }],
  ],
  phone: [
    ['path', { d: 'M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384' }],
  ],
  mail: [
    ['path', { d: 'm22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7' }],
    ['rect', { x: '2', y: '4', width: '20', height: '16', rx: '2' }],
  ],
  home: [
    ['path', { d: 'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8' }],
    ['path', { d: 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }],
  ],
  camera: [
    ['path', { d: 'M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z' }],
    ['circle', { cx: '12', cy: '13', r: '3' }],
  ],
  graduationCap: [
    ['path', { d: 'M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z' }],
    ['path', { d: 'M22 10v6' }],
    ['path', { d: 'M6 12.5V16a6 3 0 0 0 12 0v-3.5' }],
  ],
  building2: [
    ['path', { d: 'M10 12h4' }],
    ['path', { d: 'M10 8h4' }],
    ['path', { d: 'M14 21v-3a2 2 0 0 0-4 0v3' }],
    ['path', { d: 'M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2' }],
    ['path', { d: 'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16' }],
  ],
  send: [
    ['path', { d: 'M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z' }],
    ['path', { d: 'm21.854 2.147-10.94 10.939' }],
  ],
  clock: [
    ['path', { d: 'M12 6v6l4 2' }],
    ['circle', { cx: '12', cy: '12', r: '10' }],
  ],
  checkCircle2: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'm9 12 2 2 4-4' }],
  ],
  xCircle: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'm15 9-6 6' }],
    ['path', { d: 'm9 9 6 6' }],
  ],
  check: [['path', { d: 'M20 6 9 17l-5-5' }]],
  copy: [
    ['rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2' }],
    ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }],
  ],
  printer: [
    ['path', { d: 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' }],
    ['path', { d: 'M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6' }],
    ['rect', { x: '6', y: '14', width: '12', height: '8', rx: '1' }],
  ],
  trash2: [
    ['path', { d: 'M10 11v6' }],
    ['path', { d: 'M14 11v6' }],
    ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }],
    ['path', { d: 'M3 6h18' }],
    ['path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }],
  ],
  database: [
    ['ellipse', { cx: '12', cy: '5', rx: '9', ry: '3' }],
    ['path', { d: 'M3 5V19A9 3 0 0 0 21 19V5' }],
    ['path', { d: 'M3 12A9 3 0 0 0 21 12' }],
  ],
  download: [
    ['path', { d: 'M12 15V3' }],
    ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
    ['path', { d: 'm7 10 5 5 5-5' }],
  ],
  upload: [
    ['path', { d: 'M12 3v12' }],
    ['path', { d: 'm17 8-5-5-5 5' }],
    ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
  ],
  image: [
    ['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2', ry: '2' }],
    ['circle', { cx: '9', cy: '9', r: '2' }],
    ['path', { d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21' }],
  ],
  logOut: [
    ['path', { d: 'm16 17 5-5-5-5' }],
    ['path', { d: 'M21 12H9' }],
    ['path', { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' }],
  ],
  plus: [
    ['path', { d: 'M5 12h14' }],
    ['path', { d: 'M12 5v14' }],
  ],
  settings: [
    ['path', { d: 'M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915' }],
    ['circle', { cx: '12', cy: '12', r: '3' }],
  ],
  save: [
    ['path', { d: 'M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' }],
    ['path', { d: 'M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7' }],
    ['path', { d: 'M7 3v4a1 1 0 0 0 1 1h7' }],
  ],
  rotateCcw: [
    ['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }],
    ['path', { d: 'M3 3v5h5' }],
  ],
  fileText: [
    ['path', { d: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z' }],
    ['path', { d: 'M14 2v4a2 2 0 0 0 2 2h4' }],
    ['path', { d: 'M10 9H8' }],
    ['path', { d: 'M16 13H8' }],
    ['path', { d: 'M16 17H8' }],
  ],
  alertCircle: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['line', { x1: '12', x2: '12', y1: '8', y2: '12' }],
    ['line', { x1: '12', x2: '12.01', y1: '16', y2: '16' }],
  ],
  alertTriangle: [
    ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }],
    ['path', { d: 'M12 9v4' }],
    ['path', { d: 'M12 17h.01' }],
  ],
  info: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M12 16v-4' }],
    ['path', { d: 'M12 8h.01' }],
  ],
  loader2: [['path', { d: 'M21 12a9 9 0 1 1-6.219-8.56' }]],
  lock: [
    ['rect', { width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2' }],
    ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }],
  ],
  eye: [
    ['path', { d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0' }],
    ['circle', { cx: '12', cy: '12', r: '3' }],
  ],
  eyeOff: [
    ['path', { d: 'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49' }],
    ['path', { d: 'M14.084 14.158a3 3 0 0 1-4.242-4.242' }],
    ['path', { d: 'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143' }],
    ['path', { d: 'm2 2 20 20' }],
  ],
  qrCode: [
    ['rect', { width: '5', height: '5', x: '3', y: '3', rx: '1' }],
    ['rect', { width: '5', height: '5', x: '16', y: '3', rx: '1' }],
    ['rect', { width: '5', height: '5', x: '3', y: '16', rx: '1' }],
    ['path', { d: 'M21 16h-3a2 2 0 0 0-2 2v3' }],
    ['path', { d: 'M21 21v.01' }],
    ['path', { d: 'M12 7v3a2 2 0 0 1-2 2H7' }],
    ['path', { d: 'M3 12h.01' }],
    ['path', { d: 'M12 3h.01' }],
    ['path', { d: 'M12 16v.01' }],
    ['path', { d: 'M16 12h1' }],
    ['path', { d: 'M21 12v.01' }],
    ['path', { d: 'M12 21v-1' }],
  ],
  slidersHorizontal: [
    ['path', { d: 'M10 5H3' }],
    ['path', { d: 'M12 19H3' }],
    ['path', { d: 'M14 3v4' }],
    ['path', { d: 'M16 17v4' }],
    ['path', { d: 'M21 12h-9' }],
    ['path', { d: 'M21 19h-5' }],
    ['path', { d: 'M21 5h-7' }],
    ['path', { d: 'M8 10v4' }],
    ['path', { d: 'M8 12H3' }],
  ],
  smartphone: [
    ['rect', { width: '14', height: '20', x: '5', y: '2', rx: '2', ry: '2' }],
    ['path', { d: 'M12 18h.01' }],
  ],
  star: [
    ['path', { d: 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z' }],
  ],
  messageQuote: [
    ['path', { d: 'M14 14a2 2 0 0 0 2-2V8h-2' }],
    ['path', { d: 'M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z' }],
    ['path', { d: 'M8 14a2 2 0 0 0 2-2V8H8' }],
  ],
  userCircle: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['circle', { cx: '12', cy: '10', r: '3' }],
    ['path', { d: 'M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662' }],
  ],
  chevronDown: [['path', { d: 'm6 9 6 6 6-6' }]],
  maximize2: [
    ['path', { d: 'M15 3h6v6' }],
    ['path', { d: 'm21 3-7 7' }],
    ['path', { d: 'm3 21 7-7' }],
    ['path', { d: 'M9 21H3v-6' }],
  ],
  minimize2: [
    ['path', { d: 'm14 10 7-7' }],
    ['path', { d: 'M20 10h-6V4' }],
    ['path', { d: 'm3 21 7-7' }],
    ['path', { d: 'M4 14h6v6' }],
  ],
  pause: [
    ['rect', { x: '14', y: '3', width: '5', height: '18', rx: '1' }],
    ['rect', { x: '5', y: '3', width: '5', height: '18', rx: '1' }],
  ],
  play: [
    ['path', { d: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z' }],
  ],
  volume2: [
    ['path', { d: 'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z' }],
    ['path', { d: 'M16 9a5 5 0 0 1 0 6' }],
    ['path', { d: 'M19.364 18.364a9 9 0 0 0 0-12.728' }],
  ],
  volumeX: [
    ['path', { d: 'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z' }],
    ['line', { x1: '22', x2: '16', y1: '9', y2: '15' }],
    ['line', { x1: '16', x2: '22', y1: '9', y2: '15' }],
  ],
  barChart3: [
    ['path', { d: 'M3 3v16a2 2 0 0 0 2 2h16' }],
    ['path', { d: 'M18 17V9' }],
    ['path', { d: 'M13 17V5' }],
    ['path', { d: 'M8 17v-3' }],
  ],
  clipboardCheck: [
    ['rect', { width: '8', height: '4', x: '8', y: '2', rx: '1', ry: '1' }],
    ['path', { d: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' }],
    ['path', { d: 'm9 14 2 2 4-4' }],
  ],
  inbox: [
    ['path', { d: 'M22 12h-6l-2 3h-4l-2-3H2' }],
    ['path', { d: 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z' }],
  ],
  table2: [
    ['path', { d: 'M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18' }],
  ],
  pencil: [
    ['path', { d: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' }],
    ['path', { d: 'm15 5 4 4' }],
  ],
  briefcase: [
    ['path', { d: 'M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16' }],
    ['rect', { width: '20', height: '14', x: '2', y: '6', rx: '2' }],
  ],
  panelLeft: [
    ['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }],
    ['path', { d: 'M9 3v18' }],
  ],
  landmark: [
    ['line', { x1: '3', x2: '21', y1: '22', y2: '22' }],
    ['line', { x1: '6', x2: '6', y1: '18', y2: '11' }],
    ['line', { x1: '10', x2: '10', y1: '18', y2: '11' }],
    ['line', { x1: '14', x2: '14', y1: '18', y2: '11' }],
    ['line', { x1: '18', x2: '18', y1: '18', y2: '11' }],
    ['path', { d: 'M12 2 20 7H4z' }],
  ],
  clipboardList: [
    ['rect', { width: '8', height: '4', x: '8', y: '2', rx: '1', ry: '1' }],
    ['path', { d: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' }],
    ['path', { d: 'M12 11h4' }],
    ['path', { d: 'M12 16h4' }],
    ['path', { d: 'M8 11h.01' }],
    ['path', { d: 'M8 16h.01' }],
  ],
  bookOpen: [
    ['path', { d: 'M12 7v14' }],
    ['path', { d: 'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z' }],
  ],
} as const satisfies Record<string, readonly SvgNode[]>;

export function GlobeIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.globe} className={className} {...props} />;
}

export function MenuIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.menu} className={className} {...props} />;
}

export function CloseIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.x} className={className} strokeWidth={2.2} {...props} />;
}

export function ShieldCheckIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.shieldCheck} className={className} {...props} />;
}

export function ShieldIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.shield} className={className} {...props} />;
}

export function ArrowLeftIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.arrowLeft} className={className} strokeWidth={2.2} {...props} />;
}

export function ArrowRightIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.arrowRight} className={className} strokeWidth={2.2} {...props} />;
}

export function UsersIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.users} className={className} {...props} />;
}

export function UserIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.user} className={className} {...props} />;
}

export function UserPlusIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.userPlus} className={className} {...props} />;
}

export function CalendarIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.calendar} className={className} {...props} />;
}

export function CalendarCheckIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.calendarCheck} className={className} {...props} />;
}

export function TentIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.tent} className={className} {...props} />;
}

export function FlagIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.flag} className={className} {...props} />;
}

export function CompassIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.compass} className={className} {...props} />;
}

export function HeartHandshakeIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.heartHandshake} className={className} {...props} />;
}

export function LeadershipIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.award} className={className} {...props} />;
}

export function SearchIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.search} className={className} {...props} />;
}

export function MapPinIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.mapPin} className={className} {...props} />;
}

export function PhoneIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.phone} className={className} {...props} />;
}

export function MailIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.mail} className={className} {...props} />;
}

export function HomeIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.home} className={className} {...props} />;
}

export function CameraIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.camera} className={className} {...props} />;
}

export function GraduationCapIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.graduationCap} className={className} {...props} />;
}

export function BuildingIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.building2} className={className} {...props} />;
}

export function SendIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.send} className={className} {...props} />;
}

export function ClockIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.clock} className={className} {...props} />;
}

export function CheckCircleIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.checkCircle2} className={className} {...props} />;
}

export function XCircleIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.xCircle} className={className} {...props} />;
}

export function CheckIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.check} className={className} strokeWidth={2.4} {...props} />;
}

export function CopyIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.copy} className={className} {...props} />;
}

export function PrinterIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.printer} className={className} {...props} />;
}

export function TrashIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.trash2} className={className} {...props} />;
}

export function DatabaseIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.database} className={className} {...props} />;
}

export function DownloadIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.download} className={className} {...props} />;
}

export function UploadIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.upload} className={className} {...props} />;
}

export function ImageFrameIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.image} className={className} {...props} />;
}

export function LogOutIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.logOut} className={className} {...props} />;
}

export function PlusIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.plus} className={className} strokeWidth={2.2} {...props} />;
}

export function SettingsIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.settings} className={className} {...props} />;
}

export function SaveIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.save} className={className} {...props} />;
}

export function RotateCcwIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.rotateCcw} className={className} {...props} />;
}

export function FileTextIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.fileText} className={className} {...props} />;
}

export function AlertCircleIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.alertCircle} className={className} {...props} />;
}

export function AlertTriangleIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.alertTriangle} className={className} {...props} />;
}

export function InfoIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.info} className={className} {...props} />;
}

export function SpinnerIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.loader2} className={className} strokeWidth={2.2} {...props} />;
}

export function LockIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.lock} className={className} {...props} />;
}

export function EyeIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.eye} className={className} {...props} />;
}

export function EyeOffIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.eyeOff} className={className} {...props} />;
}

export function QrCodeIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.qrCode} className={className} {...props} />;
}

export function SlidersIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.slidersHorizontal} className={className} {...props} />;
}

export function StarIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.star} className={className} {...props} />;
}

export function MessageQuoteIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.messageQuote} className={className} {...props} />;
}

export function SmartphoneIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.smartphone} className={className} {...props} />;
}

export function UserCircleIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.userCircle} className={className} {...props} />;
}

export function ChevronDownIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.chevronDown} className={className} {...props} />;
}

export function MaximizeIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.maximize2} className={className} {...props} />;
}

export function MinimizeIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.minimize2} className={className} {...props} />;
}

export function PauseIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.pause} className={className} {...props} />;
}

export function PlayIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.play} className={className} {...props} />;
}

export function Volume2Icon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.volume2} className={className} {...props} />;
}

export function VolumeXIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.volumeX} className={className} {...props} />;
}

export function BarChartIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.barChart3} className={className} {...props} />;
}

export function ClipboardCheckIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.clipboardCheck} className={className} {...props} />;
}

export function InboxIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.inbox} className={className} {...props} />;
}

export function TableIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.table2} className={className} {...props} />;
}

export function PencilIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.pencil} className={className} {...props} />;
}

export function BriefcaseIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.briefcase} className={className} {...props} />;
}

export function PanelLeftIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.panelLeft} className={className} {...props} />;
}

export function LandmarkIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.landmark} className={className} {...props} />;
}

export function ClipboardListIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.clipboardList} className={className} {...props} />;
}

export function BookOpenIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return <StrokeIcon nodes={ICON_NODES.bookOpen} className={className} {...props} />;
}

/* ============================================================================
 * Bold Solid-Filled Signposting Vector Icons (High-Contrast Medallion Style)
 * Designed for crisp visibility inside Navy (#073B70) & Orange (#F47721) badges
 * ============================================================================ */

/** Solid 3-person scout members group silhouette */
export function SolidUsersIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <circle cx="12" cy="7" r="3.4" />
      <path d="M12 11.6c-3.5 0-6.2 2-6.2 4.8V19c0 .6.4 1 1 1h10.4c.6 0 1-.4 1-1v-2.6c0-2.8-2.7-4.8-6.2-4.8Z" />
      <circle cx="5.2" cy="8.8" r="2.3" opacity="0.9" />
      <path d="M4.8 12.2c-2.2 0-3.8 1.4-3.8 3.3v2.3c0 .5.4.9.9.9h2.7v-2.3c0-1.6.7-3 1.9-3.9-.5-.2-1.1-.3-1.7-.3Z" opacity="0.9" />
      <circle cx="18.8" cy="8.8" r="2.3" opacity="0.9" />
      <path d="M19.2 12.2c-.6 0-1.2.1-1.7.3 1.2.9 1.9 2.3 1.9 3.9v2.3h2.7c.5 0 .9-.4.9-.9v-2.3c0-1.9-1.6-3.3-3.8-3.3Z" opacity="0.9" />
    </svg>
  );
}

/** Solid scout hiker carrying a pennant flag silhouette (Activities & Expeditions) */
export function SolidHikerFlagIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <circle cx="10.4" cy="4.8" r="2.1" />
      <path d="M7 9.1c.2-1 1-1.6 2-1.6h2.2c.8 0 1.5.4 1.9 1.1l1.2 1.9h1.9c.6 0 1 .4 1 1s-.4 1-1 1h-2.5c-.4 0-.7-.2-.9-.5l-.8-1.3-.6 2.8 1.8 2.4c.2.2.3.5.3.8V21c0 .6-.5 1.1-1.1 1.1-.5 0-1-.4-1.1-.9l-.4-3.7-2.2-2.7-1.1 3.7-1.7 3.1c-.3.5-.9.7-1.4.4-.5-.3-.7-.9-.4-1.4l1.5-2.8 1.2-4.6-.9.2-.6 2.5c-.1.5-.6.9-1.2.7-.5-.1-.9-.6-.7-1.2l.8-3.3c.1-.4.4-.7.8-.8Z" />
      <path d="M5.5 8.2c-1 0-1.7.7-1.9 1.7l-.5 2.6c-.1.7.3 1.3 1 1.4l1.5.3.9-4.7-.1-1.1c-.2-.1-.5-.2-.9-.2Z" opacity="0.9" />
      <path d="M16.9 2.6c.4 0 .8.3.8.8V21c0 .4-.4.8-.8.8s-.8-.4-.8-.8V3.4c0-.5.4-.8.8-.8Z" />
      <path d="M17.5 3.1h4.6c.4 0 .7.4.5.8l-1 1.7 1 1.7c.2.4-.1.8-.5.8h-4.6v-5Z" />
    </svg>
  );
}

/** Solid scout A-frame tent silhouette with crossed ridge poles */
export function SolidTentIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M12 2.2c.3 0 .6.2.7.5l.8 1.5L21 18.6H22c.5 0 1 .4 1 1s-.5 1-1 1H2c-.5 0-1-.4-1-1s.5-1 1-1h1l7.5-14.4.8-1.5c.1-.3.4-.5.7-.5Zm0 6.8L8.4 18.6h2.9V13c0-.4.3-.7.7-.7s.7.3.7.7v5.6h2.9L12 9Z" />
      <path d="M8.7 2.9c.3-.3.8-.2 1 .2l1.4 2.1-1.3.9-1.4-2.1c-.2-.4-.1-.9.3-1.1Zm6.6 0c.4.2.5.7.3 1.1L14.2 6.1l-1.3-.9 1.4-2.1c.2-.4.7-.5 1-.2Z" opacity="0.88" />
    </svg>
  );
}

/** Solid scout troop flag / banner pennant silhouette */
export function SolidTroopFlagIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M5.2 2.5c.7 0 1.2.5 1.2 1.2V21c0 .7-.5 1.2-1.2 1.2S4 21.7 4 21V3.7c0-.7.5-1.2 1.2-1.2Z" />
      <path d="M7.2 3.8h12.6c.7 0 1.2.8.8 1.4l-2.3 3.9 2.3 3.9c.4.6-.1 1.4-.8 1.4H7.2V3.8Zm6.3 2.5-.6 1.5-1.6.1 1.2 1-.4 1.6 1.4-.9 1.4.9-.4-1.6 1.2-1-1.6-.1-.6-1.5Z" />
    </svg>
  );
}

/** Solid announcement megaphone silhouette (News & Announcements) */
export function SolidMegaphoneIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M18.6 3.2c.6-.3 1.4.1 1.4.8v11.6c0 .7-.8 1.1-1.4.8L11.2 13H5.5C3.6 13 2 11.4 2 9.5S3.6 6 5.5 6h5.7l7.4-2.8Z" />
      <path d="M6.4 14.5h2.9l1.2 4.6c.2.7-.3 1.4-1 1.4h-1c-.5 0-1-.4-1.1-.9l-1-5.1Z" />
      <path d="M21.4 7.7c.8.6 1.2 1.3 1.2 2.1s-.4 1.5-1.2 2.1c-.4.3-1 .1-1.1-.4-.1-.4.1-.8.4-1.1.3-.2.4-.4.4-.6s-.1-.4-.4-.6c-.3-.2-.5-.7-.4-1.1.1-.5.7-.7 1.1-.4Z" opacity="0.9" />
    </svg>
  );
}

/** Solid 4-tile sections grid silhouette (Platform Sections) */
export function SolidGridIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="3" width="8" height="8" rx="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" opacity="0.82" />
    </svg>
  );
}

/** Solid calendar silhouette with cutout event dots (Activities & Programs) */
export function SolidCalendarEventsIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M7.5 2.5c.6 0 1 .4 1 1V5h7V3.5c0-.6.4-1 1-1s1 .4 1 1V5H19c1.7 0 3 1.3 3 3v11c0 1.7-1.3 3-3 3H5c-1.7 0-3-1.3-3-3V8c0-1.7 1.3-3 3-3h1.5V3.5c0-.6.4-1 1-1ZM4.5 10v8.8c0 .4.3.7.7.7h13.6c.4 0 .7-.3.7-.7V10h-15Zm3 2.5H10V15H7.5v-2.5Zm3.5 0h2.5V15H11v-2.5Zm3.5 0H17V15h-2.5v-2.5Zm-7 3.5H10v2H7.5v-2Zm3.5 0h2.5v2H11v-2Z" />
    </svg>
  );
}

/** Solid folder silhouette (Documents & Sections) */
export function SolidFolderIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M4 4.5h5.2c.6 0 1.2.3 1.6.8l1.1 1.4H20c1.7 0 3 1.3 3 3v7.8c0 1.7-1.3 3-3 3H4c-1.7 0-3-1.3-3-3v-10c0-1.7 1.3-3 3-3Z" />
    </svg>
  );
}

/** Solid user-plus silhouette (Registration / Enrollment) */
export function SolidUserPlusIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <circle cx="9.2" cy="7.5" r="3.8" />
      <path d="M9.2 12.6c-4 0-7.2 2.4-7.2 5.4V20c0 .6.4 1 1 1h12.4c.6 0 1-.4 1-1v-2c0-3-3.2-5.4-7.2-5.4Z" />
      <path d="M19 6.5c.6 0 1 .4 1 1v2.2h2.2c.6 0 1 .4 1 1s-.4 1-1 1H20v2.2c0 .6-.4 1-1 1s-1-.4-1-1v-2.2h-2.2c-.6 0-1-.4-1-1s.4-1 1-1H18V7.5c0-.6.4-1 1-1Z" />
    </svg>
  );
}

/** Solid single user silhouette (Account / Admin Space) */
export function SolidUserIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <circle cx="12" cy="7.5" r="4.2" />
      <path d="M12 13c-4.5 0-8 2.6-8 5.9V20c0 .8.7 1.5 1.5 1.5h13c.8 0 1.5-.7 1.5-1.5v-1.1c0-3.3-3.5-5.9-8-5.9Z" />
    </svg>
  );
}

/** Solid map location pin silhouette (Headquarters & Branches) */
export function SolidMapPinIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M12 2C7.6 2 4 5.6 4 10c0 5.4 6.5 11 7.4 11.7.3.3.9.3 1.2 0C13.5 21 20 15.4 20 10c0-4.4-3.6-8-8-8Zm0 11.2c-1.8 0-3.2-1.4-3.2-3.2S10.2 6.8 12 6.8s3.2 1.4 3.2 3.2-1.4 3.2-3.2 3.2Z" />
    </svg>
  );
}

/** Solid presentation video play icon */
export function SolidFilmIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M4 4h16c1.7 0 3 1.3 3 3v10c0 1.7-1.3 3-3 3H4c-1.7 0-3-1.3-3-3V7c0-1.7 1.3-3 3-3Zm6 4.7v6.6c0 .7.8 1.1 1.4.8l5.3-3.3c.6-.4.6-1.2 0-1.6l-5.3-3.3c-.6-.3-1.4.1-1.4.8Z" />
    </svg>
  );
}

/** Solid dual chat bubbles silhouette (Forum / Opinions / Feedback) */
export function SolidChatQuoteIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M4.5 3.5h11c1.7 0 3 1.3 3 3v5.5c0 1.7-1.3 3-3 3H9.3l-3.6 3c-.6.5-1.5.1-1.5-.7V15H4.5c-1.7 0-3-1.3-3-3V6.5c0-1.7 1.3-3 3-3Zm2.5 4.2v1.6h6V7.7H7Zm0 3.1v1.6h4.2v-1.6H7Z" />
      <path d="M19.5 8.5c1.6.1 2.9 1.4 2.9 3v5.3c0 1.5-1.2 2.8-2.7 2.9v2c0 .7-.8 1.1-1.4.6l-3.1-2.6h-4.6c-.8 0-1.5-.3-2-.8l.9-.8h6.4c2.4 0 4.3-1.9 4.3-4.3V8.5Z" opacity="0.88" />
    </svg>
  );
}

/** Solid magnifying glass silhouette (Tracking Lookup) */
export function SolidSearchBadgeIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M10.5 3a7.5 7.5 0 0 1 5.95 12.06l4.24 4.25a1.25 1.25 0 1 1-1.77 1.77l-4.25-4.24A7.5 7.5 0 1 1 10.5 3Zm0 2.7a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6Z" />
    </svg>
  );
}

/** Solid document sheet with checkmark silhouette (Downloadable Forms & Docs) */
export function SolidDocumentIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M6.5 2h7.6c.5 0 1 .2 1.4.6l4 4c.4.4.6.9.6 1.4V19c0 1.7-1.3 3-3 3H6.5c-1.7 0-3-1.3-3-3V5c0-1.7 1.3-3 3-3Zm7 1.8V7c0 .6.4 1 1 1h3.2L13.5 3.8ZM7 11.5V13h10v-1.5H7Zm0 3.5v1.5h7V15H7Z" />
    </svg>
  );
}

/** Solid award / star medallion silhouette (Partners & Excellence) */
export function SolidAwardIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M12 2.2a6.4 6.4 0 1 1 0 12.8 6.4 6.4 0 0 1 0-12.8Zm0 3.1-1 2.2-2.4.2 1.8 1.6-.6 2.3L12 10.4l2.2 1.2-.6-2.3 1.8-1.6-2.4-.2-1-2.2ZM8.3 15.6l-1.2 5.4c-.1.6.5 1.1 1 .8L12 19.6l3.9 2.2c.5.3 1.1-.2 1-.8l-1.2-5.4c-1.1.5-2.4.8-3.7.8s-2.6-.3-3.7-.8Z" />
    </svg>
  );
}

/** Solid Scout Member Passport / ID Badge silhouette (Member Profile) */
export function SolidScoutPassportIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M4.5 3.5h15A2.5 2.5 0 0 1 22 6v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18V6a2.5 2.5 0 0 1 2.5-2.5Zm4.2 4.2a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Zm0 5.6c-2 0-3.5 1.1-3.5 2.5v.9h7v-.9c0-1.4-1.5-2.5-3.5-2.5Zm5.5-4.3a.8.8 0 0 0 0 1.6h4.6a.8.8 0 0 0 0-1.6h-4.6Zm0 3.3a.8.8 0 0 0 0 1.6h4.6a.8.8 0 0 0 0-1.6h-4.6Zm0 3.3a.8.8 0 0 0 0 1.6h3.1a.8.8 0 0 0 0-1.6h-3.1Z" />
    </svg>
  );
}

/** Solid Official Dispatch / Bulletin Notice Board silhouette (Member Notices) */
export function SolidScoutDispatchIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M4 3.5h16a2 2 0 0 1 2 2v11.2a2 2 0 0 1-2 2H9.2l-3.9 2.9c-.6.5-1.5 0-1.5-.8v-2.1H4a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Zm4 4.2a.8.8 0 0 0 0 1.6h8a.8.8 0 0 0 0-1.6H8Zm0 3.5a.8.8 0 0 0 0 1.6h5.5a.8.8 0 0 0 0-1.6H8Zm9.3-1.1a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Z" />
    </svg>
  );
}

/** Solid Organization Decision Decree Scroll silhouette (Decisions) */
export function SolidScoutDecreeIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M7 2.5h8.2c.6 0 1.1.2 1.5.6l3.2 3.2c.4.4.6.9.6 1.5V19a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 19V5A2.5 2.5 0 0 1 7 2.5Zm7.6 1.9V7c0 .6.4 1 1 1h2.6l-3.6-3.6ZM8 10.6a.8.8 0 0 0 0 1.6h8a.8.8 0 0 0 0-1.6H8Zm0 3.3a.8.8 0 0 0 0 1.6h5a.8.8 0 0 0 0-1.6H8Zm8.4-.7a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2Zm-1.4 4.6-.4 2.3 1.4-.9 1.4.9-.4-2.3h-2Z" />
    </svg>
  );
}

/** Solid Scout Anthem Musical Notes & Star silhouette (Chants / Anthems) */
export function SolidScoutAnthemIcon({ className = 'w-6 h-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
      <path d="M19 3.2c.5 0 .9.4.9.9v11.1a3.2 3.2 0 1 1-1.8-2.9V7.5L10 9.4v7.8a3.2 3.2 0 1 1-1.8-2.9V6.2c0-.5.3-.9.8-1l9.5-2.1h.5ZM4.8 4.2l.6 1.3 1.4.1-1.1.9.4 1.4-1.3-.8-1.2.8.3-1.4-1-.9 1.4-.1.5-1.3Z" />
    </svg>
  );
}
