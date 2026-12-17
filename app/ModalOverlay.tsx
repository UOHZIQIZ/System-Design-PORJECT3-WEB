"use client";

import { useEffect, type ReactNode, type MouseEventHandler } from "react";
import { createPortal } from "react-dom";

let openOverlays = 0;
let previousOverflow = "";

export default function ModalOverlay({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLDivElement>;
}) {
  useEffect(() => {
    if (openOverlays++ === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    return () => {
      if (--openOverlays === 0) document.body.style.overflow = previousOverflow;
    };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="overlay"
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClick?.(event);
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
