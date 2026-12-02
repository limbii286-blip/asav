import React from 'react';

interface AsavLogoProps {
  compact?: boolean;
  logoUrl?: string;
}

export const AsavLogo: React.FC<AsavLogoProps> = ({ compact = false, logoUrl }) => {
  if (logoUrl) {
    return (
      <div className="flex flex-col items-center select-none">
        <img
          src={logoUrl}
          alt="Ada Sakarya Ağır Vasıta ASAV Logo"
          className={
            compact
              ? 'w-32 h-auto object-contain select-none'
              : 'w-[208px] max-w-full h-auto object-contain select-none'
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center select-none">
      <svg
        viewBox="0 0 220 112"
        className={compact ? 'w-32 h-16' : 'w-44 h-[90px]'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Ada Sakarya Ağır Vasıta ASAV Logo"
      >
        {/* Speed lines left */}
        <path d="M18 32H62L58 37H24L18 32Z" fill="#0B2147" />
        <path d="M10 40H56L52 45H16L10 40Z" fill="#A81B33" />
        <path d="M22 48H52L49 52H27L22 48Z" fill="#0B2147" opacity="0.7" />

        {/* Cab-over European truck silhouette */}
        <g>
          {/* Trailer body */}
          <path
            d="M58 18L134 10L164 26V52H58V18Z"
            fill="#F8FAFC"
            stroke="#0B2147"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M62 24L133 16L158 29V34H62V24Z" fill="#0B2147" />
          <path d="M62 36H158V41H62V36Z" fill="#A81B33" />

          {/* Tractor cab front */}
          <path
            d="M118 22H154C160 22 164 26 165 32L168 53H114V26C114 23.8 115.8 22 118 22Z"
            fill="#0B2147"
          />
          {/* Windshield */}
          <path
            d="M122 26H152C155 26 158 28.5 158.5 32L159.5 38H120V28C120 26.9 120.9 26 122 26Z"
            fill="#E2E8F0"
          />
          {/* Grille */}
          <rect x="122" y="41" width="35" height="3" rx="1" fill="#CBD5E1" />
          <rect x="124" y="46" width="31" height="2.5" rx="1" fill="#94A3B8" />
          {/* Headlights */}
          <rect x="116" y="45" width="6" height="4" rx="1" fill="#FBBF24" />
          <rect x="159" y="45" width="6" height="4" rx="1" fill="#FBBF24" />
          {/* Wheels */}
          <circle cx="80" cy="54" r="6" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="96" cy="54" r="6" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="152" cy="54" r="6.5" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.5" />
        </g>

        {/* Winged crest base */}
        <path d="M12 60H208" stroke="#0B2147" strokeWidth="2.5" strokeLinecap="round" />

        {/* Company Title */}
        <text
          x="110"
          y="75"
          textAnchor="middle"
          fill="#0B2147"
          fontFamily="'Plus Jakarta Sans', Inter, sans-serif"
          fontWeight="800"
          fontSize="14.5"
          letterSpacing="0.8"
        >
          ADA SAKARYA
        </text>

        {/* Sub-title with crimson bars */}
        <path d="M22 85H60" stroke="#A81B33" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M160 85H198" stroke="#A81B33" strokeWidth="2.2" strokeLinecap="round" />
        <text
          x="110"
          y="88.5"
          textAnchor="middle"
          fill="#1E293B"
          fontFamily="'Plus Jakarta Sans', Inter, sans-serif"
          fontWeight="700"
          fontSize="9.5"
          letterSpacing="1.6"
        >
          AĞIR VASITA
        </text>

        {/* ASAV Emblem */}
        <path d="M36 99H76L72 103H40L36 99Z" fill="#A81B33" />
        <path d="M184 99H144L148 103H180L184 99Z" fill="#A81B33" />
        <text
          x="110"
          y="107"
          textAnchor="middle"
          fill="#0B2147"
          fontFamily="'Plus Jakarta Sans', Inter, sans-serif"
          fontWeight="900"
          fontSize="18"
          letterSpacing="3"
        >
          ASAV
        </text>
      </svg>
    </div>
  );
};
