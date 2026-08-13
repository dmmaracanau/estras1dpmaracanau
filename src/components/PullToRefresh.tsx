import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle2, ArrowDown } from 'lucide-react';
import { triggerHaptic, triggerHapticSuccess } from '../utils/haptics';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({ onRefresh, children }) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshSuccess, setRefreshSuccess] = useState(false);

  const startY = useRef<number | null>(null);
  const threshold = 70;
  const hasTriggeredThresholdHaptic = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    // Only enable when at the top of the window
    if (window.scrollY === 0 && !isRefreshing) {
      startY.current = e.touches[0].clientY;
      hasTriggeredThresholdHaptic.current = false;
    } else {
      startY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null || isRefreshing) return;

    const currentY = e.touches[0].clientY;
    const diff = currentY - startY.current;

    if (diff > 0 && window.scrollY === 0) {
      // Resistance curve for smooth pull feeling
      const distance = Math.min(diff * 0.45, 110);
      setPullDistance(distance);

      if (distance >= threshold && !hasTriggeredThresholdHaptic.current) {
        triggerHaptic(20);
        hasTriggeredThresholdHaptic.current = true;
      }
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = async () => {
    if (startY.current === null || isRefreshing) return;

    if (pullDistance >= threshold) {
      setIsRefreshing(true);
      setPullDistance(threshold);
      triggerHaptic(25);

      try {
        await onRefresh();
        setRefreshSuccess(true);
        triggerHapticSuccess();
        setTimeout(() => {
          setRefreshSuccess(false);
          setIsRefreshing(false);
          setPullDistance(0);
        }, 800);
      } catch {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }

    startY.current = null;
  };

  const progress = Math.min(pullDistance / threshold, 1);

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative min-h-screen"
    >
      {/* Pull to refresh Indicator */}
      {(pullDistance > 0 || isRefreshing) && (
        <div
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center pointer-events-none transition-transform duration-75 ease-out"
          style={{
            transform: `translateY(${Math.min(pullDistance, 80)}px)`,
            opacity: Math.min(progress * 1.2, 1),
          }}
        >
          <div className="bg-slate-900/95 border border-slate-700/80 rounded-full px-4 py-2 shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs font-bold text-slate-200">
            {refreshSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300">Escalas Atualizadas!</span>
              </>
            ) : isRefreshing ? (
              <>
                <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
                <span className="text-indigo-300">Atualizando escalas...</span>
              </>
            ) : progress >= 1 ? (
              <>
                <RefreshCw className="w-4 h-4 text-emerald-400 rotate-180 transition-transform" />
                <span className="text-emerald-300">Solte para atualizar</span>
              </>
            ) : (
              <>
                <ArrowDown
                  className="w-4 h-4 text-amber-400 transition-transform"
                  style={{ transform: `rotate(${progress * 180}deg)` }}
                />
                <span className="text-slate-300">Puxe para atualizar</span>
              </>
            )}
          </div>
        </div>
      )}

      {children}
    </div>
  );
};
