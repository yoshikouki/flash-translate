import { useEffect, useRef, useState } from "react";

const KEYBOARD_STEP = 10;

interface UseDraggableReturn {
  offset: { x: number; y: number };
  isDragging: boolean;
  handleMouseDown: (e: React.MouseEvent) => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
}

export function useDraggable(): UseDraggableReturn {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const startMouseRef = useRef({ x: 0, y: 0 });
  const startOffsetRef = useRef({ x: 0, y: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    startMouseRef.current = { x: e.clientX, y: e.clientY };
    startOffsetRef.current = offset;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    let deltaX = 0;
    let deltaY = 0;

    switch (e.key) {
      case "ArrowUp":
        deltaY = -KEYBOARD_STEP;
        break;
      case "ArrowDown":
        deltaY = KEYBOARD_STEP;
        break;
      case "ArrowLeft":
        deltaX = -KEYBOARD_STEP;
        break;
      case "ArrowRight":
        deltaX = KEYBOARD_STEP;
        break;
      case "Escape":
        setOffset({ x: 0, y: 0 });
        return;
      default:
        return;
    }

    e.preventDefault();
    setOffset({ x: offset.x + deltaX, y: offset.y + deltaY });
  };

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - startMouseRef.current.x;
      const deltaY = e.clientY - startMouseRef.current.y;
      setOffset({
        x: startOffsetRef.current.x + deltaX,
        y: startOffsetRef.current.y + deltaY,
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  return {
    offset,
    isDragging,
    handleMouseDown,
    handleKeyDown,
  };
}
