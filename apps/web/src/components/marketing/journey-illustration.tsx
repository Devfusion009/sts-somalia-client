import { useId } from "react";

/** Decorative companion to the five reasons in the dark STS introduction band. */
export function JourneyIllustration({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");

  return (
    <svg viewBox="0 0 360 164" fill="none" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <radialGradient id={`${id}-halo`}>
          <stop stopColor="#42bda7" stopOpacity=".2" />
          <stop offset="1" stopColor="#42bda7" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-globe`} x1="172" y1="28" x2="262" y2="137" gradientUnits="userSpaceOnUse">
          <stop stopColor="#268e7c" /><stop offset="1" stopColor="#0c3c35" />
        </linearGradient>
        <linearGradient id={`${id}-paper`} x1="38" y1="53" x2="174" y2="126" gradientUnits="userSpaceOnUse">
          <stop stopColor="#e7f5ee" /><stop offset="1" stopColor="#9acbbc" />
        </linearGradient>
        <clipPath id={`${id}-sphere`}><circle cx="218" cy="81" r="52" /></clipPath>
      </defs>

      <ellipse cx="208" cy="83" rx="142" ry="80" fill={`url(#${id}-halo)`} />
      <ellipse cx="197" cy="145" rx="111" ry="6" fill="#020f0d" fillOpacity=".24" />

      <circle cx="218" cy="81" r="62" stroke="#6ec8b4" strokeOpacity=".12" />
      <circle cx="218" cy="81" r="52" fill={`url(#${id}-globe)`} stroke="#75cbb6" strokeOpacity=".6" />
      <g clipPath={`url(#${id}-sphere)`}>
        <g stroke="#a9e2cc" strokeOpacity=".22" strokeWidth="1">
          <ellipse cx="218" cy="81" rx="26" ry="52" />
          <ellipse cx="218" cy="81" rx="46" ry="52" />
          <path d="M164 81h108M170 59h96M170 103h96M184 39h68M184 123h68" />
        </g>
        <g fill="#a3d7b8" fillOpacity=".52">
          <path d="m208 37 15-6 14 4-3 10-12 4-5 11-12-2-5-9z" />
          <path d="m212 64 13-7 10 6 4 11 11 7-3 17-11 10-7 18-9-3-3-20-11-13-4-13z" />
          <path d="m244 43 23 6 8 18-12 5-7-10-13 1-7-9zM266 107l12 7-6 17-14-5z" />
          <path d="m171 51 13-9 12 9-3 13-9 5-1 13-12-1-6-14zM181 86l13 5 4 15-8 17-6-3-3-18-8-7z" />
        </g>
      </g>

      <path d="M92 123c30 31 157 28 202-25 24-29 10-57-26-61" stroke="#f98942" strokeWidth="1.5" strokeDasharray="3 6" strokeLinecap="round" />
      <circle cx="94" cy="124" r="3" fill="#f98942" />

      <g transform="rotate(-9 107 89)">
        <rect x="31" y="52" width="142" height="79" rx="12" fill="#031b16" fillOpacity=".45" transform="translate(0 5)" />
        <rect x="31" y="48" width="142" height="79" rx="12" fill={`url(#${id}-paper)`} />
        <path d="M132 52v71" stroke="#467f70" strokeOpacity=".5" strokeDasharray="3 4" />
        <path d="m52 76 11 2 11-11 4 1-7 14 9 4-1 3-12-2-5 5-3-1 2-7-10-5z" fill="#147a67" />
        <path d="M49 107h26M102 107h14" stroke="#407966" strokeWidth="3" strokeLinecap="round" />
        <path d="M82 107h12" stroke="#407966" strokeDasharray="2 3" />
        <path d="M145 65v44M150 65v44M155 65v44M160 65v44" stroke="#316b5c" strokeWidth="2" strokeDasharray="8 2 2 2" />
        <circle cx="129" cy="48" r="4" fill="#0a211c" /><circle cx="129" cy="127" r="4" fill="#0a211c" />
      </g>

      <g transform="rotate(12 121 124)">
        <rect x="88" y="91" width="65" height="56" rx="8" fill="#052d26" stroke="#4da58f" />
        <rect x="94" y="97" width="53" height="44" rx="5" stroke="#78baa0" strokeOpacity=".35" />
        <circle cx="120" cy="116" r="11" stroke="#b7d8b1" strokeWidth="1.3" />
        <ellipse cx="120" cy="116" rx="4.5" ry="11" stroke="#b7d8b1" strokeWidth="1.3" />
        <path d="M109 116h22M113 132h14" stroke="#b7d8b1" strokeWidth="1.3" strokeLinecap="round" />
      </g>

      <g transform="translate(245 27) rotate(22)">
        <path d="m-22 1 17-4 7-19 5 1-2 19 16 7-1 4-17-2-7 10-4-1 3-11-16-1z" fill="#e4f5e9" stroke="#adddcd" strokeLinejoin="round" />
      </g>
      <g transform="translate(295 43)">
        <circle r="22" fill="#fb7b27" fillOpacity=".08" />
        <path d="M0-15c-8 0-14 6-14 14 0 10 14 23 14 23S14 9 14-1c0-8-6-14-14-14" fill="#f58235" />
        <circle cy="-1" r="5" fill="#fff0d8" />
      </g>
      <g transform="translate(265 126)">
        <circle r="17" fill="#0d4438" stroke="#86c9ad" strokeWidth="1.5" />
        <path d="m-7 0 5 5L8-6" stroke="#d4e6b5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path d="M48 29v10m-5-5h10M322 109v8m-4-4h8" stroke="#f7a163" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="26" cy="106" r="2" fill="#80c7ad" /><circle cx="320" cy="76" r="2" fill="#80c7ad" fillOpacity=".6" />
    </svg>
  );
}
