import { useId } from "react";

function artKind(text: string) {
  if (/bag|pack|tote|travel|carry|outdoor/i.test(text)) return "bag";
  if (/desk|tech|work|notebook|paper/i.test(text)) return "desk";
  if (/mug|bottle|cup|drink|kitchen/i.test(text)) return "cup";
  return "home";
}

/** Decorative collection artwork, not a photograph of a particular variant. */
export function ProductArt({ subject, className }: { subject: string; className?: string }) {
  const id = useId();
  const kind = artKind(subject);

  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={className}>
      <defs>
        <linearGradient id={`${id}-ground`} x2="1" y2="1">
          <stop stopColor="#eef2ff" />
          <stop offset="1" stopColor="#a5b4fc" />
        </linearGradient>
        <linearGradient id={`${id}-object`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#818cf8" />
          <stop offset="0.55" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#312e81" />
        </linearGradient>
        <radialGradient id={`${id}-shadow`}>
          <stop stopColor="#312e81" stopOpacity=".36" />
          <stop offset="1" stopColor="#312e81" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M0 0h400v300H0z" fill={`url(#${id}-ground)`} />
      <circle cx="273" cy="104" r="84" fill="#eef2ff" fillOpacity=".44" />
      <circle cx="273" cy="104" r="103" fill="none" stroke="#eef2ff" strokeOpacity=".85" />
      <path d="M0 232C107 181 287 210 400 174v126H0Z" fill="#c7d2fe" />
      <ellipse cx="209" cy="239" rx="116" ry="27" fill={`url(#${id}-shadow)`} />
      <g fill={`url(#${id}-object)`} stroke="#312e81" strokeWidth="2" strokeLinejoin="round">
        {kind === "bag" && (
          <>
            <path d="M176 87V75c0-21 48-21 48 0v12" fill="none" strokeWidth="9" />
            <path d="M142 109c8-26 24-34 58-34s50 8 58 34l19 94c5 26-12 37-36 38h-82c-24-1-41-12-36-38z" />
            <path d="M154 113q46-27 92 0" fill="none" stroke="#c7d2fe" strokeWidth="3" />
            <rect x="144" y="155" width="112" height="69" rx="15" fill="#4338ca" />
            <path d="M156 174h88m-12 0v12" fill="none" stroke="#c7d2fe" strokeWidth="3" />
            <rect x="191" y="121" width="18" height="12" rx="3" fill="#c7d2fe" stroke="none" />
          </>
        )}
        {kind === "desk" && (
          <>
            <path d="m130 100 127-20q8-1 10 8l23 117q2 10-9 13l-127 20q-10 2-12-9l-22-116q-2-10 10-13Z" />
            <path d="m149 226 127-21m-135-91 21 107m21-85 54-9m-50 28 36-6" fill="none" stroke="#c7d2fe" strokeWidth="3" />
            <path d="m274 172 29-85 9 3-29 85-8 10Z" fill="#eef2ff" />
          </>
        )}
        {kind === "cup" && (
          <>
            <path d="M247 133h25q25 0 25 24t-25 24h-21" fill="none" strokeWidth="12" />
            <path d="M133 110h125l-10 98q-3 23-54 23t-54-23Z" />
            <ellipse cx="195.5" cy="109" rx="62.5" ry="17" fill="#a5b4fc" />
            <ellipse cx="195.5" cy="111" rx="50" ry="11" fill="#312e81" stroke="none" />
            <path d="M156 130l7 67" fill="none" stroke="#c7d2fe" strokeWidth="4" />
          </>
        )}
        {kind === "home" && (
          <>
            <path d="M180 88h41v37q0 11 24 28 24 16 24 42 0 42-69 42t-69-42q0-26 24-42 25-17 25-28Z" />
            <ellipse cx="200.5" cy="88" rx="20.5" ry="6.5" fill="#a5b4fc" />
            <path d="M157 181q43 16 87 0m-99 17q55 22 111 0m-72-40q16 5 32 0" fill="none" stroke="#c7d2fe" strokeWidth="2.5" />
          </>
        )}
      </g>
    </svg>
  );
}