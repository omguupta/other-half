import React, { useCallback, useEffect, useRef } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Grid,
  Heart,
  RefreshCw,
  Sparkles,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getFrameRatioMeta } from '../utils/imageProcessing';

export function LiveVideoCall({
  videoRef,
  streamRef,
  remoteStream,
  remoteFallbackFrame,
  frameRatio = '4:5',
  cameraStatus,
  cameraError,
  mirrorCamera,
  onToggleMirror,
  onToggleCamera,
  onStartCamera,
  soundEnabled,
  onToggleSound,
  showAlignGrid,
  onToggleAlignGrid,
  partnerOnline,
  rtcStatus,
  partnerAlreadyDone,
  countdown,
  isAutoRunning,
  activeSlot,
  poseCount,
  city1,
  city2,
  modeLabel = 'live',
}) {
  const localVideoNodeRef = useRef(null);
  const remoteVideoNodeRef = useRef(null);

  const syncVideoElementStream = useCallback((el, nextStream) => {
    if (!el) return;
    if (el.srcObject !== (nextStream || null)) {
      el.srcObject = nextStream || null;
    }
    if (nextStream && el.paused) {
      el.play().catch(() => {});
    }
  }, []);

  const attachLocalVideo = useCallback(
    (el) => {
      localVideoNodeRef.current = el;
      if (videoRef) {
        videoRef.current = el;
      }
      if (el && streamRef?.current) {
        syncVideoElementStream(el, streamRef.current);
      }
    },
    [videoRef, streamRef, syncVideoElementStream]
  );

  const attachRemoteVideo = useCallback(
    (el) => {
      remoteVideoNodeRef.current = el;
      if (el && remoteStream) {
        syncVideoElementStream(el, remoteStream);
      }
    },
    [remoteStream, syncVideoElementStream]
  );

  useEffect(() => {
    syncVideoElementStream(
      localVideoNodeRef.current,
      cameraStatus === 'ready' ? streamRef?.current : null
    );
  }, [cameraStatus, streamRef, syncVideoElementStream]);

  useEffect(() => {
    syncVideoElementStream(remoteVideoNodeRef.current, remoteStream);
  }, [remoteStream, syncVideoElementStream]);

  const isLiveConnected = Boolean(remoteStream) && rtcStatus === 'connected';
  const hasAnyRemoteVideo = Boolean(remoteStream || remoteFallbackFrame);
  const myLabel = (city1 || 'YOU').trim() || 'YOU';
  const theirLabel = (city2 || 'THEM').trim() || 'THEM';
  const frameMeta = getFrameRatioMeta(frameRatio);
  const isTallFrame = frameMeta.ratio < 0.7;

  const statusBadge = (() => {
    if (isLiveConnected) {
      return {
        dot: 'bg-emerald-500 animate-pulse',
        pill: 'border-emerald-600/25 bg-emerald-50 text-emerald-800',
        text: 'Live Video Connected',
      };
    }
    if (remoteFallbackFrame) {
      return {
        dot: 'bg-emerald-500 animate-pulse',
        pill: 'border-emerald-600/25 bg-emerald-50 text-emerald-800',
        text: 'Live Video Connected (Relay)',
      };
    }
    if (partnerOnline) {
      return {
        dot: 'bg-amber-500 animate-pulse',
        pill: 'border-amber-600/25 bg-amber-50 text-amber-800',
        text: rtcStatus === 'connecting' ? 'Connecting Live Video...' : 'Partner Joined',
      };
    }
    if (partnerAlreadyDone) {
      return {
        dot: 'bg-emerald-500',
        pill: 'border-emerald-600/20 bg-emerald-50 text-emerald-800',
        text: 'Their Half is Saved',
      };
    }
    if (modeLabel === 'solo') {
      return {
        dot: 'bg-[#8b847e]',
        pill: 'border-[#181615]/12 bg-white text-[#5c5651]',
        text: 'Solo Mode · Waiting for them later',
      };
    }
    return {
      dot: 'bg-amber-500 animate-pulse',
      pill: 'border-[#181615]/12 bg-white text-[#5c5651]',
      text: 'Waiting for them to join',
    };
  })();

  return (
    <div className="w-full">
      {/* Top Status & Quick Camera Controls Row */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium shadow-2xs ${statusBadge.pill}`}
        >
          <span className={`h-2 w-2 rounded-full ${statusBadge.dot}`} />
          <span>{statusBadge.text}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {isAutoRunning && (
            <span className="font-mono-meta animate-badge-pop inline-flex items-center gap-1 rounded-full bg-[#181615] px-2.5 py-1 text-[10px] font-medium tracking-wider text-white uppercase">
              Pose {activeSlot + 1} of {poseCount}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleAlignGrid}
            title="Show or hide face guide"
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition active:scale-95 ${
              showAlignGrid
                ? 'border-[#181615]/25 bg-[#181615] text-white'
                : 'border-[#181615]/12 bg-white text-[#5c5651] hover:border-[#181615]/30'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Guide</span>
          </button>
          <button
            type="button"
            onClick={onToggleMirror}
            title="Flip your camera"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#181615]/12 bg-white text-[#4a4541] transition hover:border-[#181615]/30 active:scale-95"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute countdown & shutter sound' : 'Turn sound on'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#181615]/12 bg-white text-[#4a4541] transition hover:border-[#181615]/30 active:scale-95"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Continuous Side-by-Side Two-Way Video Call Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
        {/* LEFT VIDEO CARD: YOU */}
        <div
          style={{ aspectRatio: frameMeta.cssValue }}
          className={`relative mx-auto w-full overflow-hidden rounded-2xl border border-[#181615]/12 bg-[#181615] shadow-md transition-all duration-300 sm:rounded-3xl ${
            isTallFrame ? 'max-h-[40dvh] sm:max-h-[420px]' : ''
          }`}
        >
          <video
            ref={attachLocalVideo}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={(e) => e.currentTarget.play().catch(() => {})}
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              mirrorCamera ? '-scale-x-100' : ''
            } ${cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'}`}
          />

          {/* Subtle Face Alignment Guide */}
          {cameraStatus === 'ready' && showAlignGrid && (
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/15" />
              <div className="absolute inset-x-0 top-[36%] border-t border-dashed border-white/25" />
            </div>
          )}

          {/* Top Left Name Pill */}
          <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 sm:top-3 sm:left-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#181615] uppercase shadow-xs">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  cameraStatus === 'ready' ? 'bg-emerald-500' : 'bg-[#9a938d]'
                }`}
              />
              {myLabel}
            </span>
          </div>

          {/* Top Right Camera On/Off Button */}
          <button
            type="button"
            onClick={onToggleCamera}
            title={cameraStatus === 'ready' ? 'Turn camera off' : 'Turn camera on'}
            className="absolute top-2.5 right-2.5 z-20 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black active:scale-95 sm:top-3 sm:right-3"
          >
            {cameraStatus === 'ready' || cameraStatus === 'initializing' ? (
              <Video className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <VideoOff className="h-3.5 w-3.5 text-white/70" />
            )}
          </button>

          {/* Countdown Pop Overlay */}
          {countdown !== null && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/30">
              <span
                key={`you-${countdown}`}
                className="font-editorial animate-countdown text-6xl font-semibold text-white drop-shadow-lg sm:text-7xl"
              >
                {countdown}
              </span>
            </div>
          )}

          {/* Camera Off / Initializing / Error Placeholder */}
          {cameraStatus !== 'ready' && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#1e1b19] p-3 text-center text-white">
              {cameraStatus === 'off' ? (
                <>
                  <VideoOff className="mb-2 h-6 w-6 text-white/45" />
                  <p className="text-xs font-medium text-white/80">Camera is off</p>
                  <button
                    type="button"
                    onClick={onStartCamera}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#181615] transition active:scale-95"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Turn On
                  </button>
                </>
              ) : (
                <>
                  <Camera className="mb-2 h-6 w-6 text-white/45" />
                  <p className="text-xs font-medium text-white/80">
                    {cameraStatus === 'initializing'
                      ? 'Starting camera...'
                      : cameraError || 'Camera unavailable'}
                  </p>
                  {cameraStatus === 'error' && (
                    <button
                      type="button"
                      onClick={onStartCamera}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#181615] transition active:scale-95"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Try Again
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* RIGHT VIDEO CARD: THEM (Always mounted & stable — zero flicker) */}
        <div
          style={{ aspectRatio: frameMeta.cssValue }}
          className={`relative mx-auto w-full overflow-hidden rounded-2xl border border-[#181615]/12 bg-[#181615] shadow-md transition-all duration-300 sm:rounded-3xl ${
            isTallFrame ? 'max-h-[40dvh] sm:max-h-[420px]' : ''
          }`}
        >
          <video
            ref={attachRemoteVideo}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={(e) => e.currentTarget.play().catch(() => {})}
            className={`h-full w-full -scale-x-100 object-cover transition-opacity duration-300 ${
              remoteStream ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Broadcast Live-Frame Relay Fallback when WebRTC P2P/TURN hasn't connected */}
          {!remoteStream && remoteFallbackFrame && (
            <img
              src={remoteFallbackFrame}
              alt={`${theirLabel} live relay`}
              className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
            />
          )}

          {/* Top Left Name Pill */}
          <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 sm:top-3 sm:left-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#181615] uppercase shadow-xs">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hasAnyRemoteVideo
                    ? 'bg-emerald-500 animate-pulse'
                    : partnerOnline
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-[#9a938d]'
                }`}
              />
              {theirLabel}
            </span>
          </div>

          {/* Countdown Pop Overlay on Remote Feed Too */}
          {countdown !== null && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/30">
              <span
                key={`them-${countdown}`}
                className="font-editorial animate-countdown text-6xl font-semibold text-white drop-shadow-lg sm:text-7xl"
              >
                {countdown}
              </span>
            </div>
          )}

          {/* Friendly Waiting State when Neither WebRTC nor Frame Fallback is Active */}
          {!hasAnyRemoteVideo && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-b from-[#25211f] to-[#191615] p-3 text-center text-white">
              <div className="animate-float-accent mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
                {partnerOnline ? (
                  <Sparkles className="h-5 w-5 text-amber-200" />
                ) : (
                  <Heart className="h-5 w-5 text-rose-200" />
                )}
              </div>
              <p className="text-xs font-semibold text-white/90 sm:text-sm">
                {partnerOnline
                  ? 'Connecting video...'
                  : partnerAlreadyDone
                    ? 'Their photos are ready!'
                    : 'Waiting for them'}
              </p>
              <p className="mt-1 max-w-[160px] text-[10px] leading-snug text-white/60 sm:text-[11px]">
                {partnerOnline
                  ? 'Almost there — live camera is loading'
                  : partnerAlreadyDone
                    ? 'Snap your half to finish the strip!'
                    : 'Send them your link so you can see each other live'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
