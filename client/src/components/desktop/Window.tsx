import { useState, useRef, useEffect, type ReactNode } from 'react';
import { Minus, Square, X, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWindows } from '@/lib/window-context';
import type { AppWindow } from '@/lib/types';

interface WindowProps {
  window: AppWindow;
  children: ReactNode;
}

export function Window({ window: win, children }: WindowProps) {
  const { 
    closeWindow, 
    minimizeWindow, 
    maximizeWindow, 
    focusWindow,
    updateWindowPosition,
    activeWindowId
  } = useWindows();
  
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const windowRef = useRef<HTMLDivElement>(null);
  
  const isActive = activeWindowId === win.id;

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        updateWindowPosition(win.id, {
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset, win.id, updateWindowPosition]);

  const handleTitleBarMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - win.position.x,
      y: e.clientY - win.position.y
    });
    focusWindow(win.id);
  };

  const handleWindowClick = () => {
    if (!isActive) {
      focusWindow(win.id);
    }
  };

  const windowStyle = win.isMaximized
    ? {
        top: 0,
        left: 0,
        width: '100%',
        height: 'calc(100% - 72px)',
        borderRadius: 0,
      }
    : {
        top: win.position.y,
        left: win.position.x,
        width: win.size.width,
        height: win.size.height,
      };

  return (
    <div
      ref={windowRef}
      className={`absolute flex flex-col bg-card/95 backdrop-blur-xl border border-border/50 rounded-xl shadow-2xl overflow-hidden transition-shadow ${
        isActive ? 'shadow-primary/10' : ''
      }`}
      style={{
        ...windowStyle,
        zIndex: win.zIndex,
      }}
      onClick={handleWindowClick}
      data-testid={`window-${win.appId}`}
    >
      {/* Title bar */}
      <div 
        className={`flex items-center justify-between h-12 px-4 border-b border-border/50 cursor-move select-none ${
          isActive ? 'bg-muted/50' : 'bg-muted/30'
        }`}
        onMouseDown={handleTitleBarMouseDown}
      >
        <span className="font-display font-medium text-sm" data-testid={`text-window-title-${win.appId}`}>
          {win.title}
        </span>
        
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7"
            onClick={() => minimizeWindow(win.id)}
            data-testid={`button-minimize-${win.appId}`}
          >
            <Minus className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7"
            onClick={() => maximizeWindow(win.id)}
            data-testid={`button-maximize-${win.appId}`}
          >
            {win.isMaximized ? (
              <Square className="w-3 h-3" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7 hover:bg-destructive hover:text-destructive-foreground"
            onClick={() => closeWindow(win.id)}
            data-testid={`button-close-${win.appId}`}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Window content */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
}
