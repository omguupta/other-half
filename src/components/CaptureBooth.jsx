import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  ImagePlus,
  RefreshCw,
  Square,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { captureVideoFrame, getFilterCssClass } from '../utils/imageProcessing';
import { playCountdownBeep, playShutterSound } from '../utils/audio';

function getViewfinderAspectClass(aspectRatio, poseCount, layoutId) {
  if (poseCount === 1 && layoutId === 'cinema') return 'aspect-[16/10]';
  if (aspectRatio === '9:16') {
    if (poseCount === 1) return 'aspect-[9/16]';
    if (poseCount === 2) return 'aspect-[3/4]';
    return 'aspect-[4/5]';
  }
  if (aspectRatio === '16:9') {
    return poseCount >= 3 ? 'aspect-[16/10]' : 'aspect-[4/3]';
  }
  if (aspectRatio === '1:1') {
    if (poseCount === 1) return 'aspect-[3/4]';
    if (poseCount === 2) return 'aspect-[4/3]';
    return 'aspect-[16/10]';
  }
  if (aspectRatio === '2:3') {
    return poseCount === 1 ? 'aspect-[2/3]' : 'aspect-[4/5]';
  }
  return 'aspect-[4/5]';
}

export function CaptureBooth({
  activeRole,
  activeSlot,
  poseCount = 4,
  layoutId = 'strip4x2',
  aspectRatio = 'auto',
  myPhotos,
  partnerPhotos,
  myFilters,
  globalFilter,
  onSelectSlot,
  onCaptureFrame,
  onUploadMultiple,
  triggerFlash,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const batchInputRef = useRef(null);
  const cancelAutoRef = useRef(false);

  const [cameraStatus, setCameraStatus] = useState('initializing');
  const [cameraError, setCameraError] = useState('');
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [countdown, setCountdown] = useState(null);
  const [isAutoRunning, setIsAutoRunning] = useState(false);

  const slotIndices = Array.from({ length: poseCount }, (_, i) => i);
  const viewfinderAspect = getViewfinderAspectClass(aspectRatio, poseCount, layoutId);

  const stopCamera = () => {
    cancelAutoRef.current = true;
    setCountdown(null);
    setIsAutoRunning(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('off');
  };

  const toggleCamera = () => {
    if (cameraStatus === 'ready' || cameraStatus === 'initializing') {
      stopCamera();
    } else {
      startCamera();
    }
  };

  const startCamera = async () => {
    setCameraStatus('initializing');
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('error');
      setCameraError('Webcam API is not supported in this browser. Use Upload Photos below.');
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraStatus('ready');
    } catch (err) {
      setCameraStatus('error');
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission was declined. Enable camera access or upload photos instead.'
          : 'No webcam detected. You can upload photos directly into your strip.'
      );
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      cancelAutoRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const runSingleCountdownAndSnap = async (slotIndex) => {
    onSelectSlot(slotIndex);

    for (let step = 3; step >= 1; step--) {
      if (cancelAutoRef.current) return false;
      setCountdown(step);
      if (soundEnabled) playCountdownBeep(step);
      await sleep(850);
    }

    if (cancelAutoRef.current) {
      setCountdown(null);
      return false;
    }

    setCountdown(null);
    if (soundEnabled) playShutterSound();
    triggerFlash();

    try {
      const dataUrl = captureVideoFrame(videoRef.current, { mirror: mirrorCamera });
      onCaptureFrame(slotIndex, dataUrl);
      return true;
    } catch {
      return false;
    }
  };

  const handleSingleShot = async () => {
    if (cameraStatus !== 'ready' || countdown !== null || isAutoRunning) return;
    cancelAutoRef.current = false;
    setIsAutoRunning(true);
    await runSingleCountdownAndSnap(activeSlot);
    setIsAutoRunning(false);
  };

  const handleAutoSession = async () => {
    if (cameraStatus !== 'ready' || countdown !== null || isAutoRunning) return;
    cancelAutoRef.current = false;
    setIsAutoRunning(true);

    const emptyIndices = slotIndices.filter((i) => !myPhotos[i]);
    const queue = emptyIndices.length > 0 ? emptyIndices : slotIndices;

    for (let i = 0; i < queue.length; i++) {
      if (cancelAutoRef.current) break;
      const ok = await runSingleCountdownAndSnap(queue[i]);
      if (!ok || cancelAutoRef.current) break;
      if (i < queue.length - 1) {
        await sleep(750);
      }
    }

    setCountdown(null);
    setIsAutoRunning(false);
  };

  const handleCancelCapture = () => {
    cancelAutoRef.current = true;
    setCountdown(null);
    setIsAutoRunning(false);
  };

  const handleBatchUpload = (e) => {
    const files = Array.from(e.target.files || []).slice(0, poseCount);
    if (files.length > 0) {
      onUploadMultiple(files);
    }
    e.target.value = '';
  };

  const partnerReferencePhoto = activeRole === 'right' ? partnerPhotos[activeSlot] : null;
  const filledCount = slotIndices.filter((i) => Boolean(myPhotos[i])).length;
  const activeFilterId = myFilters?.[activeSlot] || globalFilter || 'bw';
  const filterClass = getFilterCssClass(activeFilterId);

  return (
    <section className="border-b border-[#171514]/12 py-6">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="font-mono-meta text-[10px] tracking-[0.22em] text-[#7c756f] uppercase">
            Booth Viewfinder · {activeRole === 'left' ? 'Person 1 (Left)' : 'Person 2 (Right)'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {slotIndices.map((idx) => (
            <button
              key={idx}
              type="button"
              disabled={isAutoRunning}
              onClick={() => onSelectSlot(idx)}
              className={`font-mono-meta flex h-6 w-7 items-center justify-center rounded text-[10px] transition ${
                activeSlot === idx
                  ? 'bg-[#171514] text-[#f5f2f0]'
                  : myPhotos[idx]
                    ? 'border border-[#171514]/20 bg-white text-[#171514]'
                    : 'border border-[#171514]/10 bg-transparent text-[#8e8781] hover:border-[#171514]/30'
              }`}
              title={`Select Pose 0${idx + 1}`}
            >
              0{idx + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[240px_1fr] sm:items-stretch">
        {/* Live Adaptive Viewfinder */}
        <div
          className={`relative ${viewfinderAspect} w-full max-w-[260px] justify-self-center overflow-hidden rounded-lg border border-[#171514]/15 bg-[#1a1817] transition-all duration-300 sm:justify-self-start`}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover transition-all duration-300 ${filterClass} ${
              mirrorCamera ? '-scale-x-100' : ''
            } ${cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'}`}
          />

          <button
            type="button"
            onClick={toggleCamera}
            title={
              cameraStatus === 'ready' || cameraStatus === 'initializing'
                ? 'Turn camera off'
                : 'Turn camera on'
            }
            className="font-mono-meta absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#171514]/70 px-2.5 py-1 text-[9px] tracking-[0.16em] text-white uppercase backdrop-blur-xs transition hover:bg-[#171514]"
          >
            {cameraStatus === 'ready' || cameraStatus === 'initializing' ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <Video className="h-3 w-3" />
                Cam On
              </>
            ) : (
              <>
                <VideoOff className="h-3 w-3 text-[#b3aca6]" />
                Cam Off
              </>
            )}
          </button>

          {cameraStatus === 'ready' && (
            <div className="pointer-events-none absolute inset-3 border border-white/15">
              <div className="font-mono-meta absolute top-2 left-2 rounded bg-[#171514]/55 px-2 py-0.5 text-[9px] tracking-[0.18em] text-white/90 uppercase">
                POSE 0{activeSlot + 1}
              </div>
            </div>
          )}

          {partnerReferencePhoto && cameraStatus === 'ready' && (
            <div className="pointer-events-none absolute right-2.5 bottom-2.5 w-14 overflow-hidden rounded border border-white/70 bg-white shadow-md">
              <img
                src={partnerReferencePhoto}
                alt={`Partner pose 0${activeSlot + 1}`}
                className={`aspect-[4/5] w-full object-cover ${filterClass}`}
              />
              <div className="font-mono-meta bg-[#171514]/80 py-0.5 text-center text-[7px] tracking-widest text-white uppercase">
                Partner
              </div>
            </div>
          )}

          {countdown !== null && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#171514]/35 backdrop-blur-[1px]">
              <span
                key={countdown}
                className="font-editorial animate-countdown text-7xl font-normal text-white drop-shadow-md"
              >
                {countdown}
              </span>
              <span className="font-mono-meta mt-2 text-[10px] tracking-[0.26em] text-white/85 uppercase">
                Pose 0{activeSlot + 1}
              </span>
            </div>
          )}

          {cameraStatus !== 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-[#ebe6e2]">
              {cameraStatus === 'off' ? (
                <>
                  <VideoOff className="mb-2.5 h-6 w-6 text-[#9b948e]" />
                  <p className="text-xs leading-relaxed text-[#d7d0ca]">Camera is turned off.</p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="font-mono-meta mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-[10px] tracking-wider text-white uppercase transition hover:bg-white/20"
                  >
                    <Video className="h-3 w-3" />
                    Turn Camera On
                  </button>
                </>
              ) : (
                <>
                  <Camera className="mb-2.5 h-6 w-6 text-[#b3aca6]" />
                  <p className="text-xs leading-relaxed text-[#d7d0ca]">
                    {cameraStatus === 'initializing'
                      ? 'Connecting to camera...'
                      : cameraError || 'Camera unavailable.'}
                  </p>
                  {cameraStatus === 'error' && (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="font-mono-meta mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1.5 text-[10px] tracking-wider text-white uppercase transition hover:bg-white/10"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry Camera
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Booth Controls */}
        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            {isAutoRunning ? (
              <button
                type="button"
                onClick={handleCancelCapture}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8c2d25] px-5 py-3 text-xs font-medium tracking-[0.14em] text-white uppercase transition hover:bg-[#73231d]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Countdown
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={cameraStatus !== 'ready'}
                  onClick={handleAutoSession}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#171514] px-5 py-3 text-xs font-medium tracking-[0.14em] text-[#f5f2f0] uppercase transition hover:bg-[#2d2927] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {filledCount === 0
                    ? `Start ${poseCount}-Pose Session`
                    : filledCount < poseCount
                      ? `Capture Remaining (${poseCount - filledCount})`
                      : `Retake All ${poseCount} Poses`}
                </button>

                <button
                  type="button"
                  disabled={cameraStatus !== 'ready'}
                  onClick={handleSingleShot}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-[#171514]/25 bg-white/80 px-5 py-2.5 text-xs font-medium tracking-[0.12em] text-[#171514] uppercase transition hover:border-[#171514] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Snap Pose 0{activeSlot + 1} (3s)
                </button>
              </>
            )}

            <input
              ref={batchInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleBatchUpload}
            />
            <button
              type="button"
              disabled={isAutoRunning}
              onClick={() => batchInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-dashed border-[#171514]/25 bg-transparent px-5 py-2.5 text-xs font-medium tracking-[0.12em] text-[#4d4743] uppercase transition hover:border-[#171514]/60 hover:bg-white/50 hover:text-[#171514] disabled:opacity-40"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Upload Photos Fallback
            </button>
          </div>

          <div className="space-y-3 rounded-lg bg-white/50 p-3.5 ring-1 ring-[#171514]/8">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMirrorCamera((v) => !v)}
                className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.14em] text-[#5c5651] uppercase hover:text-[#171514]"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                Mirror: {mirrorCamera ? 'On' : 'Off'}
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.14em] text-[#5c5651] uppercase hover:text-[#171514]"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                Shutter: {soundEnabled ? 'On' : 'Muted'}
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[#706a64]">
              {activeRole === 'left'
                ? `Take or upload ${poseCount === 1 ? '1 pose' : `${poseCount} poses`} for the left column. Tap the filter badge on any frame to give each photo a different look.`
                : `Your partner’s poses appear on the left. Match their ${poseCount === 1 ? 'pose' : `${poseCount} poses`} on the right, then download the combined strip.`}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
