import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed top-12 md:top-auto md:bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 md:gap-2 rounded-lg border border-amber-400/35 md:border-amber-400/40 bg-[#090C15]/55 md:bg-[#141829] px-2 py-0.5 md:px-3 md:py-1.5 text-[10px] md:text-xs font-medium text-amber-200 shadow-sm md:shadow-lg pointer-events-none">
      <WifiOff className="w-3 h-3 md:w-3.5 md:h-3.5 text-amber-400" />
      <span>Modo sin conexión activo</span>
    </div>
  );
};
