/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Info } from 'lucide-react';

interface InfoTooltipProps {
  title: string;
  formula?: string;
  example?: string;
  description: string;
  insight?: string;
  className?: string;
  align?: 'left' | 'center' | 'right';
  position?: 'top' | 'bottom';
}

export default function InfoTooltip({
  title,
  formula,
  example,
  description,
  insight,
  className = "",
  align = "center",
  position = "top"
}: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimeout = useRef<NodeJS.Timeout | null>(null);

  // Close helper on click-outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleMouseEnter = () => {
    if (hideTimeout.current) clearTimeout(hideTimeout.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    hideTimeout.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  // Alignment styling mapping
  const getPopoverPositionClasses = () => {
    const verticalClass = position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';
    switch (align) {
      case 'left':
        return `${verticalClass} left-0 -ml-2`;
      case 'right':
        return `${verticalClass} right-0 -mr-2`;
      case 'center':
      default:
        return `${verticalClass} left-1/2 -translate-x-1/2`;
    }
  };

  const getArrowClasses = () => {
    if (position === 'top') {
      switch (align) {
        case 'left':
          return 'absolute top-full left-4 -mt-[1px] border-[5px] border-transparent border-t-slate-950 pointer-events-none';
        case 'right':
          return 'absolute top-full right-4 -mt-[1px] border-[5px] border-transparent border-t-slate-950 pointer-events-none';
        case 'center':
        default:
          return 'absolute top-full left-1/2 -translate-x-1/2 -mt-[1px] border-[5px] border-transparent border-t-slate-950 pointer-events-none';
      }
    } else {
      // position === 'bottom'
      switch (align) {
        case 'left':
          return 'absolute bottom-full left-4 -mb-[1px] border-[5px] border-transparent border-b-slate-950 pointer-events-none';
        case 'right':
          return 'absolute bottom-full right-4 -mb-[1px] border-[5px] border-transparent border-b-slate-950 pointer-events-none';
        case 'center':
        default:
          return 'absolute bottom-full left-1/2 -translate-x-1/2 -mb-[1px] border-[5px] border-transparent border-b-slate-950 pointer-events-none';
      }
    }
  };

  return (
    <div 
      className={`relative inline-flex items-center ${className}`} 
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="text-slate-400 hover:text-blue-500 hover:bg-slate-100 p-1 rounded-full transition-all focus:outline-none select-none inline-flex items-center justify-center cursor-pointer duration-150"
        title="Hover or click for reference details"
      >
        <Info className="w-3.5 h-3.5 stroke-[2]" />
      </button>

      {isOpen && (
        <div 
          className={`absolute z-[150] w-64 p-3 bg-slate-950 text-white rounded-lg shadow-2xl border border-slate-800 text-[10.5px] text-left leading-relaxed animate-in fade-in slide-in-from-bottom-1 duration-150 ${getPopoverPositionClasses()}`}
          style={{ transformOrigin: align === 'center' ? 'bottom center' : align === 'left' ? 'bottom left' : 'bottom right' }}
        >
          {/* Popover Arrow */}
          <div className={getArrowClasses()} />

          {/* Heading */}
          <div className="font-bold text-slate-100 text-xs mb-1 font-sans flex items-center justify-between">
            <span>{title}</span>
            {formula && <span className="text-[8px] tracking-wide uppercase font-bold bg-blue-500/25 text-blue-300 px-1 rounded font-sans leading-relaxed">Calc Ref</span>}
          </div>
          
          {/* Compact Description */}
          <p className="text-slate-300 mb-2 select-none font-sans leading-normal">{description}</p>

          {/* Combined Formula / Examples in a very compact bite */}
          {(formula || example || insight) && (
            <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 space-y-1.5">
              {formula && (
                <div className="text-[10px] text-blue-300">
                  <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Formula:</span>
                  <div className="bg-slate-950 border border-slate-800 p-1 rounded font-mono text-[9px] block whitespace-pre-wrap leading-tight">{formula}</div>
                </div>
              )}
              {example && (
                <div className="text-[10px] text-amber-300">
                  <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Example:</span>
                  <div className="bg-slate-950 border border-slate-800 p-1 rounded text-[9.5px] block leading-tight">{example}</div>
                </div>
              )}
              {insight && (
                <div className="text-[10px] text-emerald-300">
                  <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block mb-0.5">Ops Insight:</span>
                  <p className="text-[9.5px] leading-tight text-slate-300">{insight}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
