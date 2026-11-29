import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { Camera, RefreshCw, Check, X, AlertCircle } from 'lucide-react';

export const CameraCaptureModal = ({ isOpen, onClose, title = 'Tomar Fotografía', onCapture }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [isCaptured, setIsCaptured] = useState(false);
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [isInitializing, setIsInitializing] = useState(true);

  // Stop camera tracks cleanly
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  // Start camera stream
  const startCamera = async () => {
    setIsInitializing(true);
    setCameraError('');
    setIsCaptured(false);
    setCapturedBlob(null);

    stopCamera();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Su navegador no soporta el acceso a la cámara.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      console.warn('Error al iniciar cámara:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Permiso denegado. Permita el acceso a la cámara en su navegador para tomar la foto.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('No se encontró ninguna cámara conectada en su dispositivo.');
      } else {
        setCameraError('No se pudo acceder a la cámara: ' + (err.message || 'Error desconocido'));
      }
    } finally {
      setIsInitializing(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const handleTakePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (blob) {
          setCapturedBlob(blob);
          setIsCaptured(true);
          // Pause camera stream while showing captured photo
          video.pause();
        }
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRetake = () => {
    setIsCaptured(false);
    setCapturedBlob(null);
    if (videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  };

  const handleAccept = () => {
    if (!capturedBlob) return;
    const filename = `dui_camara_${Date.now()}.jpg`;
    const file = new File([capturedBlob], filename, { type: 'image/jpeg' });
    onCapture(file);
    stopCamera();
    onClose();
  };

  const handleCloseModal = () => {
    stopCamera();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title={title}
      subtitle="Alinee el documento de identidad dentro del recuadro y capture la foto"
      maxWidth="620px"
      disableBackdropClose={true}
    >
      <div className="flex flex-col gap-4">
        {cameraError ? (
          <div className="p-6 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-2xl flex flex-col items-center gap-3 text-center">
            <AlertCircle size={32} className="text-rose-500" />
            <p className="font-semibold">{cameraError}</p>
            <button
              type="button"
              onClick={startCamera}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-full text-xs font-semibold hover:bg-rose-700 transition cursor-pointer border-none"
            >
              <RefreshCw size={14} /> Reintentar conexión
            </button>
          </div>
        ) : (
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] flex items-center justify-center border border-(--border-light) shadow-inner">
            {/* Live Video */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${isCaptured ? 'hidden' : 'block'}`}
            />

            {/* Canvas for snapshot preview */}
            <canvas
              ref={canvasRef}
              className={`w-full h-full object-cover ${isCaptured ? 'block' : 'hidden'}`}
            />

            {/* Document Guide Frame Overlay */}
            {!cameraError && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
                <div className="w-full h-full border-2 border-dashed border-white/70 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.4)] flex flex-col justify-between p-3">
                  <div className="flex justify-between text-[0.68rem] text-white/80 font-semibold tracking-wider uppercase">
                    <span>Marco de guía</span>
                    <span>Documento DUI</span>
                  </div>
                  <div className="text-center text-[0.72rem] text-white/90 bg-black/40 backdrop-blur-xs py-1 px-3 rounded-full self-center">
                    {isCaptured ? 'Vista previa capturada' : 'Alinee el documento aquí'}
                  </div>
                </div>
              </div>
            )}

            {isInitializing && (
              <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center text-white text-xs gap-2">
                <RefreshCw size={18} className="animate-spin text-(--accent)" />
                <span>Iniciando cámara...</span>
              </div>
            )}
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleCloseModal}
            className="inline-flex items-center gap-1.5 rounded-full border border-(--border) bg-(--bg-surface) hover:bg-(--bg-hover) text-(--text-secondary) font-sans font-semibold py-2 px-4 text-xs cursor-pointer transition shadow-xs"
          >
            <X size={15} /> Cancelar
          </button>

          {!cameraError && (
            <div className="flex items-center gap-2">
              {isCaptured ? (
                <>
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="inline-flex items-center gap-1.5 rounded-full border border-(--border) bg-(--bg-surface) hover:bg-(--bg-hover) text-(--text-primary) font-sans font-semibold py-2 px-4 text-xs cursor-pointer transition shadow-xs"
                  >
                    <RefreshCw size={14} /> Tomar otra foto
                  </button>
                  <button
                    type="button"
                    onClick={handleAccept}
                    className="inline-flex items-center gap-1.5 rounded-full border-none bg-(--accent) hover:bg-(--accent-hover) text-white font-sans font-semibold py-2 px-5 text-xs cursor-pointer transition shadow-[0_4px_14px_var(--accent-shadow)]"
                  >
                    <Check size={15} /> Aceptar foto
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleTakePhoto}
                  disabled={isInitializing}
                  className="inline-flex items-center gap-2 rounded-full border-none bg-(--accent) hover:bg-(--accent-hover) text-white font-sans font-semibold py-2 px-6 text-xs cursor-pointer transition shadow-[0_4px_14px_var(--accent-shadow)] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Camera size={16} /> Capturar foto
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
