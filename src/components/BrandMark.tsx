import React from 'react';

interface BrandMarkProps {
  appName: string;
  logoUrl?: string;
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ appName, logoUrl, compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={appName}
          referrerPolicy="no-referrer"
          className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-8 h-8 rounded-lg bg-[#0F294A] text-white flex items-center justify-center shrink-0"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 20h18" strokeLinecap="round" />
            <path d="M5 20V8l7-4 7 4v12" strokeLinejoin="round" />
            <path d="M9 20v-6h6v6" strokeLinejoin="round" />
            <path d="M12 4v6" strokeLinecap="round" />
          </svg>
        </div>
      )}
      {!compact && (
        <span className="font-display font-bold text-base tracking-tight text-slate-900 truncate">
          {appName || 'BIC Construction Hub'}
        </span>
      )}
    </div>
  );
};
