import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ZoomContext = createContext(null);

const IS_ELECTRON = typeof window !== 'undefined' && !!window.electronAPI;

const MIN_ZOOM     = 0.7;
const MAX_ZOOM     = 1.1;
const STEP         = 0.05;
const DEFAULT_ZOOM = 1.0;
const LS_KEY       = 'PAWNSHOP_ZOOM';

function clamp(v) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v));
}

export function ZoomProvider({ children }) {
  const [zoom, setZoomState] = useState(DEFAULT_ZOOM);

  // On mount, read persisted zoom
  useEffect(() => {
    (async () => {
      if (IS_ELECTRON) {
        try {
          const z = await window.electronAPI.getZoom();
          setZoomState(clamp(z));
        } catch (_) {}
      } else {
        const saved = parseFloat(localStorage.getItem(LS_KEY)) || DEFAULT_ZOOM;
        setZoomState(clamp(saved));
        document.documentElement.style.fontSize = `${clamp(saved) * 100}%`;
      }
    })();
  }, []);

  const applyZoom = useCallback(async (level) => {
    const clamped = clamp(level);
    if (IS_ELECTRON) {
      try {
        const actual = await window.electronAPI.setZoom(clamped);
        setZoomState(actual);
      } catch (_) {
        setZoomState(clamped);
      }
    } else {
      document.documentElement.style.fontSize = `${clamped * 100}%`;
      localStorage.setItem(LS_KEY, clamped);
      setZoomState(clamped);
    }
  }, []);

  const zoomIn    = useCallback(() => applyZoom(zoom + STEP), [zoom, applyZoom]);
  const zoomOut   = useCallback(() => applyZoom(zoom - STEP), [zoom, applyZoom]);
  const zoomReset = useCallback(async () => {
    if (IS_ELECTRON) {
      try {
        const z = await window.electronAPI.resetZoom();
        setZoomState(z);
      } catch (_) {
        applyZoom(DEFAULT_ZOOM);
      }
    } else {
      applyZoom(DEFAULT_ZOOM);
    }
  }, [applyZoom]);

  return (
    <ZoomContext.Provider value={{
      zoom,
      zoomIn,
      zoomOut,
      zoomReset,
      setZoom: applyZoom,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      step:    STEP,
      isElectron: IS_ELECTRON,
    }}>
      {children}
    </ZoomContext.Provider>
  );
}

export const useZoom = () => {
  const ctx = useContext(ZoomContext);
  if (!ctx) throw new Error('useZoom must be used inside <ZoomProvider>');
  return ctx;
};
