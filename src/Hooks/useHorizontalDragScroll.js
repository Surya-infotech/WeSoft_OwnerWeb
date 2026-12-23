import { useCallback, useRef } from "react";

/** Reusable horizontal drag-to-scroll hook for scrollable button strips (menus, deals). */
const useHorizontalDragScroll = () => {
  const ref = useRef(null);
  const isDraggingRef = useRef(false);

  const setRef = useCallback((node) => {
    if (ref.current && ref.current._cleanupDragScroll) {
      ref.current._cleanupDragScroll();
    }
    ref.current = node;
    if (node) {
      let isDown = false;
      let startX = 0;
      let startScrollLeft = 0;
      let hasMoved = false;

      const onMouseDown = (e) => {
        if (e.button !== 0) return;
        isDown = true;
        hasMoved = false;
        isDraggingRef.current = false;
        startX = e.clientX;
        startScrollLeft = node.scrollLeft;
      };

      const onMouseMove = (e) => {
        if (!isDown) return;
        const diffX = e.clientX - startX;
        if (!hasMoved && Math.abs(diffX) > 4) {
          hasMoved = true;
          isDraggingRef.current = true;
          node.classList.add("is-dragging");
        }
        if (hasMoved) {
          e.preventDefault();
          node.scrollLeft = startScrollLeft - diffX;
        }
      };

      const onMouseUp = () => {
        if (!isDown) return;
        isDown = false;
        if (hasMoved) {
          setTimeout(() => {
            isDraggingRef.current = false;
            node.classList.remove("is-dragging");
          }, 50);
        } else {
          isDraggingRef.current = false;
          node.classList.remove("is-dragging");
        }
      };

      const onWheel = (e) => {
        if (e.deltaY !== 0 && e.deltaX === 0) {
          if (node.scrollWidth > node.clientWidth) {
            e.preventDefault();
            node.scrollLeft += e.deltaY;
          }
        }
      };

      node.addEventListener("mousedown", onMouseDown);
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
      node.addEventListener("wheel", onWheel, { passive: false });

      node._cleanupDragScroll = () => {
        node.removeEventListener("mousedown", onMouseDown);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
        node.removeEventListener("wheel", onWheel);
      };
    }
  }, []);

  const handleClickCapture = useCallback((e) => {
    if (isDraggingRef.current) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, []);

  return { ref, setRef, isDraggingRef, handleClickCapture };
};

export default useHorizontalDragScroll;
