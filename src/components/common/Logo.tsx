import React from 'react';
import logoImg from '../../assets/cote-ai-logo-transparente.png';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'light' | 'dark';
}

const Logo: React.FC<LogoProps> = ({ className = '', size = 'md', variant = 'light' }) => {
  const sizeClasses = {
    sm: 'h-6 max-h-6',
    md: 'h-8 sm:h-9 max-h-9',
    lg: 'h-9 sm:h-10 max-h-10',
    xl: 'h-12 sm:h-14 max-h-14',
  };

  const pillClasses =
    variant === 'dark'
      ? 'bg-transparent'
      : 'bg-slate-900 px-3 py-1.5 rounded-xl shadow-sm border border-slate-800/80';

  return (
    <div className={`inline-flex items-center justify-center select-none ${pillClasses} ${className}`}>
      <img
        src={logoImg}
        alt="Cote AI"
        className={`w-auto object-contain max-h-full ${sizeClasses[size] || 'h-8 sm:h-9'}`}
        style={{
          backgroundColor: 'transparent',
        }}
      />
    </div>
  );
};

export default Logo;
