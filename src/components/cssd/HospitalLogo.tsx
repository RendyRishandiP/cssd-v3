// src/components/cssd/HospitalLogo.tsx

import React, { useState } from 'react';

interface HospitalLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  darkBackground?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-11 w-11',
};

const PIXEL_SIZE: Record<'sm' | 'md' | 'lg', number> = {
  sm: 32,
  md: 40,
  lg: 44,
};

export const HospitalLogo: React.FC<HospitalLogoProps> = ({
  size = 'md',
  showText = false,
  darkBackground = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const px = PIXEL_SIZE[size];

  return (
    <div className="flex items-center gap-2.5">
      <div
        style={{ width: `${px}px`, height: `${px}px` }}
        className={`${SIZE_CLASSES[size]} relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-2xs`}
      >
        {/* Emblem cadangan di belakang */}
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2E8B57] via-[#1D6FD8] to-[#0F2C69] text-white">
          <svg
            viewBox="0 0 36 36"
            className="h-5 w-5"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="15.5" y="7" width="5" height="22" rx="2" fill="white" />
            <rect x="7" y="15.5" width="22" height="5" rx="2" fill="white" />
          </svg>
        </div>

        {/* Gambar logo asli RSU Djuansih */}
        {!imgFailed && (
          <img
            src="/logo-rsu-djuansih.png"
            alt="Logo RSU Djuansih Majalengka"
            onError={() => setImgFailed(true)}
            style={{
              width: `${px}px`,
              height: `${px}px`,
              maxWidth: `${px}px`,
              maxHeight: `${px}px`,
              objectFit: 'contain',
            }}
            className="absolute inset-0 h-full w-full bg-white p-0.5 object-contain"
          />
        )}
      </div>

      {showText && (
        <div className="leading-tight">
          <div
            className={`text-xs font-bold tracking-tight ${
              darkBackground ? 'text-white' : 'text-[#0F2C69]'
            }`}
          >
            RSU DJUANSIH MAJALENGKA
          </div>
          <div
            className={`text-[10px] ${
              darkBackground ? 'text-blue-200' : 'text-slate-500'
            }`}
          >
            Instalasi CSSD • Sterilisasi & DTT
          </div>
        </div>
      )}
    </div>
  );
};