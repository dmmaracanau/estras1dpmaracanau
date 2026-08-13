import React, { useEffect, useState, useRef } from 'react';
import { X } from 'lucide-react';

interface MobileBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
}) => {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartY = useRef<number | null>(null);

  // Lock body scroll when mobile sheet is open (only on mobile screen widths)
  useEffect(() => {
    const isMobileScreen = typeof window !== 'undefined' && window.innerWidth < 768;
    if (isOpen && isMobileScreen) {
      document.body.style.overflow = 'hidden';
      setDragY(0);
      setIsDragging(false);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const currentY = e.touches[0].clientY;
    const deltaY = currentY - touchStartY.current;
    if (deltaY > 0) {
      // Dragging downwards
      setDragY(deltaY);
    }
  };

  const handleTouchEnd = () => {
    if (dragY > 80) {
      // Dismiss sheet if dragged down more than 80px
      onClose();
    }
    setDragY(0);
    setIsDragging(false);
    touchStartY.current = null;
  };

  return (
    <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end animate-fade-in">
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
        style={{ opacity: dragY > 0 ? Math.max(0.2, 1 - dragY / 300) : 1 }}
      />

      {/* Slide-Up Bottom Sheet Card */}
      <div
        className={`relative w-full max-h-[85vh] bg-slate-900 border-t border-slate-700/80 rounded-t-3xl shadow-2xl flex flex-col z-10 overflow-hidden ${
          isDragging ? 'transition-none' : 'transition-transform duration-200 ease-out animate-slide-up'
        }`}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
        }}
      >
        {/* Touch / Swipe Drag Handle & Header Area */}
        <div
          className="pt-3 pb-2 px-5 bg-slate-900 select-none cursor-grab active:cursor-grabbing border-b border-slate-800 shrink-0 touch-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="flex justify-center pb-2">
            <div className="w-12 h-1.5 bg-slate-600/80 rounded-full" />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">{title}</h3>
              {subtitle && <p className="text-xs text-amber-400 font-medium mt-0.5">{subtitle}</p>}
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition active:scale-95"
              title="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Content */}
        <div className="p-4 overflow-y-auto custom-scrollbar flex-grow space-y-4 pb-12">
          {children}
        </div>
      </div>
    </div>
  );
};

