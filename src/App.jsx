import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Clapperboard,
  Copy,
  Download,
  Heart,
  KeyRound,
  Link2,
  Palette,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import { LiveVideoCall } from './components/LiveVideoCall';
import { PhotoStrip } from './components/PhotoStrip';
import { DispenserStage } from './components/DispenserStage';
import { EditorialDetails, SONG_PRESETS } from './components/EditorialDetails';
import { JoinCodeModal } from './components/JoinCodeModal';
import {
  FRAME_RATIOS,
  captureVideoFrame,
  createDefaultCaptions,
  exportStripPng,
  getDefaultLayoutForCount,
  processUploadedImage,
} from './utils/imageProcessing';
import { buildDefaultCouplePairs } from './utils/reelGenerator';
import { playCountdownBeep, playPrinterSound, playShutterSound } from './utils/audio';
import {
  buildShareableUrl,
  createCoCaptureBackupChannel,
  generateSessionCode,
  getIncomingSessionCode,
  loadSessionFromSupabase,
  normalizeCode,
  saveSessionToSupabase,
  subscribeToSession,
} from './utils/sync';
import { createLivePartnerRoom } from './utils/webrtcRoom';

function getTodayLabel() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  return `${mm}.${dd}.${yy}`;
}

const CAPTURE_STAGES = new Set(['waiting', 'soloPrep', 'ready', 'capturing', 'halfReady']);

export default function App() {
  // 4-Screen Progressive Flow:
  // Screen 1: 'intro'
  // Screen 2: 'waiting' | 'soloPrep' | 'ready' | 'capturing' | 'halfReady'
  // Screen 3: 'reveal'
  // Screen 4: 'customize'
  const [boothStage, setBoothStage] = useState(() =>
    getIncomingSessionCode() ? 'waiting' : 'intro'
  );
  const [showQuickSetup, setShowQuickSetup] = useState(false);

  const [sessionCode, setSessionCode] = useState(() => {
    return getIncomingSessionCode() || generateSessionCode();
  });
  const [leftPhotos, setLeftPhotos] = useState([null, null, null, null]);
  const [rightPhotos, setRightPhotos] = useState([null, null, null, null]);
  const [leftFilters, setLeftFilters] = useState(['bw', 'bw', 'bw', 'bw']);
  const [rightFilters, setRightFilters] = useState(['bw', 'bw', 'bw', 'bw']);
  const [leftCaptions, setLeftCaptions] = useState(() => createDefaultCaptions());
  const [rightCaptions, setRightCaptions] = useState(() => createDefaultCaptions());
  const [selectedCaptionTarget, setSelectedCaptionTarget] = useState({ role: 'left', index: 0 });
  const [selectedFilterTarget, setSelectedFilterTarget] = useState({
    role: 'left',
    index: 0,
    fromStripTap: false,
  });
  const [tabSwitchSignal, setTabSwitchSignal] = useState(0);
  const [openTabSignal, setOpenTabSignal] = useState({ tab: 'filters', seq: 0 });
  const [couplePairs, setCouplePairs] = useState(() => buildDefaultCouplePairs(4));
  const [pairsCustomized, setPairsCustomized] = useState(false);
  const [reelRatio, setReelRatio] = useState('4:5');
  const [directionMode, setDirectionMode] = useState('random');
  const [customPattern, setCustomPattern] = useState('UDRL');
  const [globalFilter, setGlobalFilter] = useState('bw');
  const [poseCount, setPoseCount] = useState(4);
  const [layoutId, setLayoutId] = useState('strip4x2');
  const [frameRatio, setFrameRatio] = useState('4:5');
  const [collageRatio, setCollageRatio] = useState('auto');
  const [frameTheme, setFrameTheme] = useState('none');
  const [showTitle, setShowTitle] = useState(true);
  const [stripTitle, setStripTitle] = useState('OTHER HALF');
  const [captionMode, setCaptionMode] = useState('single');
  const [leftNote, setLeftNote] = useState('Same frame, wherever we are');
  const [rightNote, setRightNote] = useState('Always in your corner');

  const [activeRole, setActiveRole] = useState('left');
  const [activeSlot, setActiveSlot] = useState(0);
  const [retakingSlot, setRetakingSlot] = useState(null);

  const [city1, setCity1] = useState('YOU');
  const [city2, setCity2] = useState('THEM');
  const [songTitle, setSongTitle] = useState(SONG_PRESETS[0].title);
  const [songLyric, setSongLyric] = useState(SONG_PRESETS[0].lyric);
  const [activeLyricCue, setActiveLyricCue] = useState(SONG_PRESETS[0].cues[0]);
  const [dateLabel, setDateLabel] = useState(() => getTodayLabel());

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const liveRoomRef = useRef(null);
  const backupChannelRef = useRef(null);
  const handledCoCaptureIdsRef = useRef(new Set());
  const cancelAutoRef = useRef(false);
  const hasStartedCamOnceRef = useRef(false);

  const [cameraStatus, setCameraStatus] = useState('idle');
  const [cameraError, setCameraError] = useState('');
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showAlignGrid, setShowAlignGrid] = useState(true);
  const [countdown, setCountdown] = useState(null);
  const [isAutoRunning, setIsAutoRunning] = useState(false);

  const [remoteStream, setRemoteStream] = useState(null);
  const [remoteFallbackFrame, setRemoteFallbackFrame] = useState(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [rtcStatus, setRtcStatus] = useState('waiting');

  const [flashId, setFlashId] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [hasUnsavedActivity, setHasUnsavedActivity] = useState(false);

  const activeRoleRef = useRef(activeRole);
  activeRoleRef.current = activeRole;
  const boothStageRef = useRef(boothStage);
  boothStageRef.current = boothStage;
  const isAutoRunningRef = useRef(isAutoRunning);
  isAutoRunningRef.current = isAutoRunning;
  const cameraStatusRef = useRef(cameraStatus);
  cameraStatusRef.current = cameraStatus;
  const leftPhotosRef = useRef(leftPhotos);
  leftPhotosRef.current = leftPhotos;
  const rightPhotosRef = useRef(rightPhotos);
  rightPhotosRef.current = rightPhotos;
  const leftNoteRef = useRef(leftNote);
  leftNoteRef.current = leftNote;
  const rightNoteRef = useRef(rightNote);
  rightNoteRef.current = rightNote;
  const poseCountRef = useRef(poseCount);
  poseCountRef.current = poseCount;
  const pairsCustomizedRef = useRef(pairsCustomized);
  pairsCustomizedRef.current = pairsCustomized;
  const saveInFlightRef = useRef(false);
  const queuedSaveRef = useRef(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  const stopCamera = useCallback(() => {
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
    liveRoomRef.current?.notifyLocalStreamChanged();
  }, []);

  const startCamera = useCallback(async () => {
    hasStartedCamOnceRef.current = true;
    setCameraStatus('initializing');
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('error');
      setCameraError('Camera not supported in this browser.');
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640, max: 960 },
          height: { ideal: 800, max: 1280 },
          frameRate: { ideal: 24, max: 30 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraStatus('ready');
      liveRoomRef.current?.notifyLocalStreamChanged();
    } catch (err) {
      setCameraStatus('error');
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission blocked — allow access to snap photos.'
          : 'No camera found.'
      );
    }
  }, []);

  const toggleCamera = useCallback(() => {
    if (cameraStatus === 'ready' || cameraStatus === 'initializing') {
      stopCamera();
    } else {
      startCamera();
    }
  }, [cameraStatus, startCamera, stopCamera]);

  // Start camera cleanly when user enters Screen 2 (and clean up on unmount)
  useEffect(() => {
    if (CAPTURE_STAGES.has(boothStage) && !hasStartedCamOnceRef.current) {
      startCamera();
    }
  }, [boothStage, startCamera]);

  useEffect(() => {
    return () => {
      cancelAutoRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const applyLoadedSession = useCallback(
    (session, label) => {
      const nextLeft = session.leftPhotos || [null, null, null, null];
      const nextRight = session.rightPhotos || [null, null, null, null];
      const nextCount = Math.max(1, Math.min(4, Number(session.poseCount) || 4));
      setSessionCode(session.code || generateSessionCode());
      setLeftPhotos(nextLeft);
      setRightPhotos(nextRight);
      leftPhotosRef.current = nextLeft;
      rightPhotosRef.current = nextRight;
      setPoseCount(nextCount);
      setCouplePairs(buildDefaultCouplePairs(nextCount));
      setPairsCustomized(false);
      setLayoutId(session.layoutId || getDefaultLayoutForCount(nextCount));
      setFrameRatio(session.frameRatio || '4:5');
      setCollageRatio(session.collageRatio || 'auto');
      setFrameTheme(session.frameTheme || 'none');
      setShowTitle(session.showTitle !== undefined ? Boolean(session.showTitle) : true);
      setStripTitle(session.stripTitle !== undefined ? session.stripTitle : 'OTHER HALF');
      setCaptionMode(session.captionMode === 'dual' ? 'dual' : 'single');
      if (session.leftNote !== undefined) setLeftNote(session.leftNote);
      if (session.rightNote !== undefined) setRightNote(session.rightNote);
      setGlobalFilter(session.globalFilter || 'bw');
      setLeftFilters(session.leftFilters || ['bw', 'bw', 'bw', 'bw']);
      setRightFilters(session.rightFilters || ['bw', 'bw', 'bw', 'bw']);

      if (session.city1 !== undefined) setCity1(session.city1);
      if (session.city2 !== undefined) setCity2(session.city2);
      if (session.songTitle !== undefined) setSongTitle(session.songTitle);
      if (session.songLyric !== undefined) setSongLyric(session.songLyric);
      if (session.dateLabel) setDateLabel(session.dateLabel);

      const sliceLeft = nextLeft.slice(0, nextCount);
      const sliceRight = nextRight.slice(0, nextCount);
      const leftFilled = sliceLeft.filter(Boolean).length;
      const rightFilled = sliceRight.filter(Boolean).length;
      setRetakingSlot(null);

      if (leftFilled >= nextCount && rightFilled >= nextCount) {
        setBoothStage('reveal');
      } else {
        setBoothStage('ready');
      }

      if (rightFilled < nextCount) {
        setActiveRole('right');
        const firstEmptyRight = sliceRight.findIndex((p) => !p);
        setActiveSlot(firstEmptyRight >= 0 ? firstEmptyRight : 0);
      } else {
        setActiveRole('left');
        setActiveSlot(0);
      }

      setHasUnsavedActivity(false);
      if (label) showToast(label);
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    const incomingCode = getIncomingSessionCode();

    if (!incomingCode) {
      setHydrated(true);
      return;
    }

    loadSessionFromSupabase(incomingCode).then(({ session }) => {
      if (!active) return;
      if (session) {
        applyLoadedSession(session, `Joined room ${session.code}`);
      } else {
        setActiveRole('right');
        setBoothStage('ready');
      }
      setHydrated(true);
    });

    return () => {
      active = false;
    };
  }, [applyLoadedSession]);

  const arraysShallowEqual = (a, b) => {
    if (a === b) return true;
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  };

  // Column-isolated update: left only accepts right_photos; right only accepts left_photos
  const applyRemotePartnerUpdate = useCallback(
    (remote) => {
      if (!remote) return;

      if (activeRoleRef.current === 'left') {
        if (!arraysShallowEqual(remote.rightPhotos, rightPhotosRef.current)) {
          rightPhotosRef.current = remote.rightPhotos;
          setRightPhotos(remote.rightPhotos);
        }
      } else {
        if (!arraysShallowEqual(remote.leftPhotos, leftPhotosRef.current)) {
          leftPhotosRef.current = remote.leftPhotos;
          setLeftPhotos(remote.leftPhotos);
        }
        if (remote.songTitle && remote.songTitle !== songTitle) {
          setSongTitle(remote.songTitle);
        }
        if (remote.songLyric && remote.songLyric !== songLyric) {
          setSongLyric(remote.songLyric);
        }
      }
    },
    [songTitle, songLyric]
  );

  useEffect(() => {
    if (boothStage !== 'halfReady') return;
    const sliceLeft = leftPhotos.slice(0, poseCount);
    const sliceRight = rightPhotos.slice(0, poseCount);
    if (sliceLeft.every(Boolean) && sliceRight.every(Boolean)) {
      if (soundEnabled) playPrinterSound();
      setBoothStage('reveal');
    }
  }, [boothStage, leftPhotos, rightPhotos, poseCount, soundEnabled]);

  const pullLatestFromSupabase = useCallback(async () => {
    if (!sessionCode) return;
    const { session } = await loadSessionFromSupabase(sessionCode);
    if (session) {
      applyRemotePartnerUpdate(session);
    }
  }, [sessionCode, applyRemotePartnerUpdate]);

  useEffect(() => {
    if (!hydrated || !sessionCode) return;

    const unsubscribe = subscribeToSession(sessionCode, (remote) => {
      applyRemotePartnerUpdate(remote);
    });

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        pullLatestFromSupabase();
      }
    }, 2500);

    return () => {
      unsubscribe();
      clearInterval(pollInterval);
    };
  }, [hydrated, sessionCode, applyRemotePartnerUpdate, pullLatestFromSupabase]);

  const persistSessionNow = useCallback(
    async (overrides = {}) => {
      if (saveInFlightRef.current) {
        queuedSaveRef.current = true;
        return true;
      }

      saveInFlightRef.current = true;
      try {
        const { error } = await saveSessionToSupabase(
          sessionCode,
          {
            leftPhotos: leftPhotosRef.current,
            rightPhotos: rightPhotosRef.current,
            globalFilter,
            city1,
            city2,
            songTitle,
            songLyric,
            dateLabel,
            ...overrides,
          },
          activeRoleRef.current
        );
        return !error;
      } finally {
        saveInFlightRef.current = false;
        if (queuedSaveRef.current) {
          queuedSaveRef.current = false;
          persistSessionNow();
        }
      }
    },
    [sessionCode, globalFilter, city1, city2, songTitle, songLyric, dateLabel]
  );

  const handleMyHalfCompleted = useCallback(async () => {
    await persistSessionNow();
    const count = poseCountRef.current;
    const otherCol = (
      activeRoleRef.current === 'left' ? rightPhotosRef.current : leftPhotosRef.current
    ).slice(0, count);

    if (otherCol.every(Boolean)) {
      if (soundEnabled) playPrinterSound();
      setBoothStage('reveal');
    } else {
      const shareUrl = buildShareableUrl(sessionCode);
      window.history.replaceState(null, '', shareUrl);
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2600);
        showToast('Your half is saved & link copied!');
      } catch {
        showToast('Your half is saved — send them the link!');
      }
      setBoothStage('halfReady');
    }
  }, [persistSessionNow, soundEnabled, sessionCode, showToast]);

  const markDirty = () => {
    setHasUnsavedActivity(true);
  };

  const setPhotoAtSlot = useCallback(
    (role, index, dataUrl) => {
      if (role === 'left') {
        const next = [...leftPhotosRef.current];
        next[index] = dataUrl;
        leftPhotosRef.current = next;
        setLeftPhotos(next);
      } else {
        const next = [...rightPhotosRef.current];
        next[index] = dataUrl;
        rightPhotosRef.current = next;
        setRightPhotos(next);
      }
      persistSessionNow();
    },
    [persistSessionNow]
  );

  const handleCaptureFrame = useCallback(
    (slotIndex, dataUrl) => {
      const role = activeRoleRef.current;
      setPhotoAtSlot(role, slotIndex, dataUrl);
      setRetakingSlot(null);

      const current = (role === 'left' ? leftPhotosRef.current : rightPhotosRef.current).slice(
        0,
        poseCountRef.current
      );
      const nextEmpty = current.findIndex((p) => !p);
      if (nextEmpty !== -1) {
        setActiveSlot(nextEmpty);
      }
    },
    [setPhotoAtSlot]
  );

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const sleepUntil = async (targetEpochMs) => {
    const remaining = targetEpochMs - Date.now();
    if (remaining > 8) {
      await sleep(remaining);
    }
  };

  const getCuesForCurrentSong = useCallback(() => {
    const preset = SONG_PRESETS.find((s) => s.title === songTitle);
    if (preset) return preset.cues;
    const words = (songLyric || 'TOGETHER IN ONE FRAME').toUpperCase().split(/\s+/);
    const chunks = [];
    for (let i = 0; i < words.length; i += 3) {
      chunks.push(words.slice(i, i + 3).join(' '));
    }
    return chunks.length > 0 ? chunks : ['STRIKE A POSE'];
  }, [songTitle, songLyric]);

  const runSingleCountdownAndSnap = useCallback(
    async (slotIndex, poseStartEpoch = Date.now()) => {
      setActiveSlot(slotIndex);

      for (let step = 3; step >= 1; step--) {
        if (cancelAutoRef.current) return false;
        setCountdown(step);
        if (soundEnabled) playCountdownBeep(step);
        const stepEndEpoch = poseStartEpoch + (4 - step) * 800;
        await sleepUntil(stepEndEpoch);
      }

      if (cancelAutoRef.current) {
        setCountdown(null);
        return false;
      }

      setCountdown(null);
      if (soundEnabled) playShutterSound();
      setFlashId((n) => n + 1);

      if (cameraStatusRef.current !== 'ready') {
        return false;
      }

      try {
        const dataUrl = captureVideoFrame(videoRef.current, { mirror: mirrorCamera });
        handleCaptureFrame(slotIndex, dataUrl);
        return true;
      } catch {
        return false;
      }
    },
    [soundEnabled, mirrorCamera, handleCaptureFrame]
  );

  const runFullBoothSequence = useCallback(
    async (startFromEmptyOnly = true, syncStartEpoch = Date.now(), forcedPoseCount = null) => {
      if (cameraStatusRef.current !== 'ready' || isAutoRunningRef.current) return;
      cancelAutoRef.current = false;
      setIsAutoRunning(true);
      setBoothStage('capturing');

      const effectiveCount = forcedPoseCount
        ? Math.max(1, Math.min(4, Number(forcedPoseCount)))
        : poseCountRef.current;
      if (forcedPoseCount && effectiveCount !== poseCountRef.current) {
        setPoseCount(effectiveCount);
        setLayoutId(getDefaultLayoutForCount(effectiveCount));
        if (!pairsCustomizedRef.current) {
          setCouplePairs(buildDefaultCouplePairs(effectiveCount));
        }
      }

      const cues = getCuesForCurrentSong();
      setActiveLyricCue(cues[0]);

      const now = Date.now();
      const clampedStart =
        syncStartEpoch > now + 4500 ? now + 800 : Math.max(now, syncStartEpoch);
      if (clampedStart > now) {
        await sleepUntil(clampedStart);
      }

      const slotIndices = Array.from({ length: effectiveCount }, (_, i) => i);
      const currentCol =
        activeRoleRef.current === 'left' ? leftPhotosRef.current : rightPhotosRef.current;
      const emptyIndices = slotIndices.filter((i) => !currentCol[i]);
      const queue = startFromEmptyOnly && emptyIndices.length > 0 ? emptyIndices : slotIndices;

      const poseDurationMs = 3 * 800 + 650;

      for (let i = 0; i < queue.length; i++) {
        if (cancelAutoRef.current) break;
        const slotIdx = queue[i];
        const poseStartEpoch = clampedStart + i * poseDurationMs;
        const nextCue = cues[i % cues.length];
        setActiveLyricCue((prev) => (prev === nextCue ? prev : nextCue));
        setRetakingSlot(slotIdx);

        const ok = await runSingleCountdownAndSnap(slotIdx, poseStartEpoch);
        if (!ok || cancelAutoRef.current) break;

        if (i < queue.length - 1) {
          await sleepUntil(poseStartEpoch + poseDurationMs);
        }
      }

      setCountdown(null);
      setRetakingSlot(null);
      setIsAutoRunning(false);

      if (!cancelAutoRef.current) {
        await handleMyHalfCompleted();
      } else {
        setBoothStage(partnerOnline ? 'ready' : 'soloPrep');
      }
    },
    [getCuesForCurrentSong, runSingleCountdownAndSnap, handleMyHalfCompleted, partnerOnline]
  );

  const executeCoCaptureEvent = useCallback(
    async (payload) => {
      if (!payload?.eventId) return;
      if (handledCoCaptureIdsRef.current.has(payload.eventId)) return;
      handledCoCaptureIdsRef.current.add(payload.eventId);

      if (isAutoRunningRef.current) return;
      const count = payload.poseCount || poseCountRef.current;
      const myCol = (
        activeRoleRef.current === 'left' ? leftPhotosRef.current : rightPhotosRef.current
      ).slice(0, count);

      if (
        (boothStageRef.current === 'reveal' ||
          boothStageRef.current === 'customize' ||
          boothStageRef.current === 'halfReady') &&
        myCol.every(Boolean)
      ) {
        return;
      }

      if (cameraStatusRef.current !== 'ready') {
        showToast('Your partner pressed Start! Turn on your camera to snap together.');
        return;
      }

      if (payload.mode === 'session') {
        await runFullBoothSequence(true, payload.startAt || Date.now(), payload.poseCount);
      }
    },
    [runFullBoothSequence, showToast]
  );

  useEffect(() => {
    if (!hydrated || !sessionCode) return;

    setRemoteStream(null);
    setRemoteFallbackFrame(null);
    setPartnerOnline(false);
    setRtcStatus('waiting');

    const room = createLivePartnerRoom(sessionCode, {
      role: activeRole,
      getLocalStream: () => streamRef.current,
      getLocalVideoEl: () => videoRef.current,
      onPartnerOnlineChange: (online) => {
        setPartnerOnline(online);
        if (online) {
          setBoothStage((prev) =>
            prev === 'intro' || prev === 'waiting' || prev === 'soloPrep' ? 'ready' : prev
          );
        } else {
          setBoothStage((prev) => (prev === 'ready' ? 'waiting' : prev));
        }
      },
      onRemoteStreamChange: (stream) => {
        setRemoteStream(stream);
        if (stream) {
          setRemoteFallbackFrame(null);
        }
      },
      onRemoteFrameChange: (frameDataUrl) => {
        setRemoteFallbackFrame(frameDataUrl);
      },
      onRtcStatusChange: (status) => {
        setRtcStatus(status);
      },
      onCoCaptureTrigger: (payload) => {
        executeCoCaptureEvent(payload);
      },
    });

    const backupChannel = createCoCaptureBackupChannel(sessionCode, (payload) => {
      executeCoCaptureEvent(payload);
    });

    liveRoomRef.current = room;
    backupChannelRef.current = backupChannel;

    return () => {
      room.destroy();
      backupChannel.destroy();
      if (liveRoomRef.current === room) {
        liveRoomRef.current = null;
      }
      if (backupChannelRef.current === backupChannel) {
        backupChannelRef.current = null;
      }
    };
  }, [hydrated, sessionCode, activeRole, executeCoCaptureEvent]);

  useEffect(() => {
    if (!hydrated || !hasUnsavedActivity) return;
    const timer = setTimeout(() => {
      setHasUnsavedActivity(false);
      persistSessionNow();
    }, 500);
    return () => clearTimeout(timer);
  }, [
    hydrated,
    hasUnsavedActivity,
    persistSessionNow,
    globalFilter,
    city1,
    city2,
    songTitle,
    songLyric,
  ]);

  const handleStartLiveTogether = async () => {
    setBoothStage(partnerOnline ? 'ready' : 'waiting');
    const saved = await persistSessionNow();
    const shareUrl = buildShareableUrl(sessionCode);
    window.history.replaceState(null, '', shareUrl);
    if (saved) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2600);
        showToast('Invite link copied! Send it to your other half.');
      } catch {
        // Optional clipboard
      }
    }
  };

  const handleOpenSoloBooth = () => {
    setBoothStage('soloPrep');
  };

  const handleCopyShareLink = async () => {
    await persistSessionNow();
    const shareUrl = buildShareableUrl(sessionCode);
    window.history.replaceState(null, '', shareUrl);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      showToast('Link copied! Paste it in chat to share.');
    } catch {
      showToast('Copy the link shown below.');
    }
  };

  const handleStartTogetherSession = () => {
    if (cameraStatus !== 'ready' || countdown !== null || isAutoRunning) return;
    const payload = {
      eventId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mode: 'session',
      initiatedBy: activeRole,
      poseCount,
      startAt: Date.now() + 800,
    };
    liveRoomRef.current?.sendCoCapture(payload);
    backupChannelRef.current?.sendBackupCoCapture(payload);
    executeCoCaptureEvent(payload);
  };

  const handleSingleShot = async () => {
    if (cameraStatus !== 'ready' || countdown !== null || isAutoRunning) return;
    cancelAutoRef.current = false;
    setIsAutoRunning(true);
    await runSingleCountdownAndSnap(activeSlot, Date.now());
    setIsAutoRunning(false);

    const col = (activeRole === 'left' ? leftPhotosRef.current : rightPhotosRef.current).slice(
      0,
      poseCount
    );
    if (col.every(Boolean)) {
      await handleMyHalfCompleted();
    }
  };

  const handleCancelCapture = () => {
    cancelAutoRef.current = true;
    setCountdown(null);
    setRetakingSlot(null);
    setIsAutoRunning(false);
    setBoothStage(partnerOnline ? 'ready' : 'soloPrep');
  };

  const handleChangeGlobalFilter = (nextFilter) => {
    markDirty();
    setGlobalFilter(nextFilter);
    const all4 = [nextFilter, nextFilter, nextFilter, nextFilter];
    setLeftFilters(all4);
    setRightFilters(all4);
  };

  const handleChangeSlotFilter = (role, index, nextFilter) => {
    if (role === 'left') {
      setLeftFilters((prev) => prev.map((f, i) => (i === index ? nextFilter : f)));
    } else {
      setRightFilters((prev) => prev.map((f, i) => (i === index ? nextFilter : f)));
    }
  };

  const handleChangePoseCount = (nextCount) => {
    const clamped = Math.max(1, Math.min(4, Number(nextCount) || 4));
    setPoseCount(clamped);
    setLayoutId(getDefaultLayoutForCount(clamped));
    setActiveSlot((prev) => (prev >= clamped ? 0 : prev));
    if (!pairsCustomized) {
      setCouplePairs(buildDefaultCouplePairs(clamped));
    }
  };

  const handleChangeSlotCaption = (role, index, nextCaption) => {
    if (role === 'left') {
      setLeftCaptions((prev) => prev.map((c, i) => (i === index ? nextCaption : c)));
    } else {
      setRightCaptions((prev) => prev.map((c, i) => (i === index ? nextCaption : c)));
    }
  };

  const handleUploadSingleSlot = async (role, index, file) => {
    try {
      const normalized = await processUploadedImage(file);
      setPhotoAtSlot(role, index, normalized);
      setRetakingSlot(null);
      setActiveRole(role);
      const current = (role === 'left' ? leftPhotosRef.current : rightPhotosRef.current).slice(
        0,
        poseCount
      );
      const nextEmpty = current.findIndex((p) => !p);
      setActiveSlot(nextEmpty !== -1 ? nextEmpty : index);
      if (current.every(Boolean)) {
        await handleMyHalfCompleted();
      }
    } catch {
      showToast('Could not read that image file.');
    }
  };

  const handleUploadMultiple = async (files) => {
    try {
      const processed = await Promise.all(files.map((f) => processUploadedImage(f)));
      const role = activeRoleRef.current;
      const next = [...(role === 'left' ? leftPhotosRef.current : rightPhotosRef.current)];

      let pIdx = 0;
      for (let offset = 0; offset < poseCount && pIdx < processed.length; offset++) {
        const slot = (activeSlot + offset) % poseCount;
        if (!next[slot]) {
          next[slot] = processed[pIdx++];
        }
      }
      for (let offset = 0; offset < poseCount && pIdx < processed.length; offset++) {
        const slot = (activeSlot + offset) % poseCount;
        next[slot] = processed[pIdx++];
      }

      if (role === 'left') {
        leftPhotosRef.current = next;
        setLeftPhotos(next);
      } else {
        rightPhotosRef.current = next;
        setRightPhotos(next);
      }
      setRetakingSlot(null);

      if (next.slice(0, poseCount).every(Boolean)) {
        await handleMyHalfCompleted();
      } else {
        persistSessionNow();
      }
    } catch {
      showToast('One or more uploaded images could not be read.');
    }
  };

  const handleJoinCode = async (rawCode) => {
    const clean = normalizeCode(rawCode);
    const { session, error } = await loadSessionFromSupabase(clean);

    if (error) {
      return { ok: false, message: `Connection error: ${error.message}` };
    }
    if (!session) {
      return {
        ok: false,
        message: `No room found for "${clean}". Ask them to send their invite link first.`,
      };
    }

    const shareUrl = buildShareableUrl(session.code);
    window.history.replaceState(null, '', shareUrl);
    applyLoadedSession(session, `Joined room ${clean}`);
    return { ok: true };
  };

  const handleRetakeFromReveal = () => {
    setRetakingSlot(null);
    setActiveSlot(0);
    setBoothStage(partnerOnline ? 'ready' : 'soloPrep');
  };

  const handleResetSession = () => {
    const freshCode = generateSessionCode();
    const empty4 = [null, null, null, null];
    const bw4 = ['bw', 'bw', 'bw', 'bw'];
    setSessionCode(freshCode);
    leftPhotosRef.current = empty4;
    rightPhotosRef.current = empty4;
    setLeftPhotos(empty4);
    setRightPhotos(empty4);
    setLeftFilters(bw4);
    setRightFilters(bw4);
    setLeftCaptions(createDefaultCaptions());
    setRightCaptions(createDefaultCaptions());
    setSelectedCaptionTarget({ role: 'left', index: 0 });
    setSelectedFilterTarget({ role: 'left', index: 0, fromStripTap: false });
    setOpenTabSignal({ tab: 'filters', seq: 0 });
    setCouplePairs(buildDefaultCouplePairs(4));
    setPairsCustomized(false);
    setReelRatio('4:5');
    setDirectionMode('random');
    setCustomPattern('UDRL');
    setRemoteFallbackFrame(null);
    setGlobalFilter('bw');
    setPoseCount(4);
    setLayoutId('strip4x2');
    setFrameRatio('4:5');
    setCollageRatio('auto');
    setFrameTheme('none');
    setShowTitle(true);
    setStripTitle('OTHER HALF');
    setCaptionMode('single');
    setActiveRole('left');
    setActiveSlot(0);
    setRetakingSlot(null);
    setShowQuickSetup(false);
    setBoothStage('intro');
    setDateLabel(getTodayLabel());
    setHasUnsavedActivity(false);
    window.history.replaceState(null, '', import.meta.env.BASE_URL || '/');
    showToast(`Started fresh booth ${freshCode}`);
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      const exportLeftPhotos =
        activeRole === 'right' ? rightPhotosRef.current : leftPhotosRef.current;
      const exportRightPhotos =
        activeRole === 'right' ? leftPhotosRef.current : rightPhotosRef.current;
      const exportLeftFilters = activeRole === 'right' ? rightFilters : leftFilters;
      const exportRightFilters = activeRole === 'right' ? leftFilters : rightFilters;
      const exportLeftCaptions = activeRole === 'right' ? rightCaptions : leftCaptions;
      const exportRightCaptions = activeRole === 'right' ? leftCaptions : rightCaptions;
      const exportLeftNote = activeRole === 'right' ? rightNoteRef.current : leftNoteRef.current;
      const exportRightNote = activeRole === 'right' ? leftNoteRef.current : rightNoteRef.current;

      const pngUrl = await exportStripPng({
        leftPhotos: exportLeftPhotos,
        rightPhotos: exportRightPhotos,
        leftFilters: exportLeftFilters,
        rightFilters: exportRightFilters,
        leftCaptions: exportLeftCaptions,
        rightCaptions: exportRightCaptions,
        globalFilter,
        poseCount,
        layoutId,
        frameRatio,
        collageRatio,
        frameTheme,
        showTitle,
        stripTitle,
        captionMode,
        leftNote: exportLeftNote,
        rightNote: exportRightNote,
        city1,
        city2,
        songTitle,
        songLyric,
        dateLabel,
      });
      const link = document.createElement('a');
      link.download = `other-half-${sessionCode.toLowerCase()}.png`;
      link.href = pngUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Photo strip saved to your device!');
    } catch {
      showToast('Could not export PNG.');
    } finally {
      setIsExporting(false);
    }
  };

  const shareUrl = buildShareableUrl(sessionCode);
  const partnerColSlice = (activeRole === 'left' ? rightPhotos : leftPhotos).slice(0, poseCount);
  const partnerAlreadyDone = partnerColSlice.every(Boolean);
  const isCaptureScreen = CAPTURE_STAGES.has(boothStage);

  const stepNumber =
    boothStage === 'intro' ? 1 : isCaptureScreen ? 2 : boothStage === 'reveal' ? 3 : 4;

  const stepLabel =
    stepNumber === 1
      ? 'Step 1 of 4 · Choose Mode'
      : stepNumber === 2
        ? boothStage === 'waiting'
          ? 'Step 2 of 4 · Invite Them'
          : boothStage === 'soloPrep'
            ? 'Step 2 of 4 · Your Half'
            : boothStage === 'halfReady'
              ? 'Step 2 of 4 · Send Link'
              : boothStage === 'capturing'
                ? 'Step 2 of 4 · Say Cheese!'
                : 'Step 2 of 4 · Ready Together'
        : stepNumber === 3
          ? 'Step 3 of 4 · Strip Reveal'
          : 'Step 4 of 4 · Customize & Share';

  const screen2Copy = (() => {
    if (boothStage === 'waiting') {
      return {
        title: 'Invite your other half',
        subtitle:
          'Send them the link so you can see each other live. As soon as they open it, you will both appear on video!',
      };
    }
    if (boothStage === 'halfReady') {
      return {
        title: 'Your half is saved!',
        subtitle:
          'Now send them the link. As soon as they add their photos, your matching strip will pop out automatically.',
      };
    }
    if (boothStage === 'soloPrep') {
      return {
        title: `Snap your ${poseCount} ${poseCount === 1 ? 'pose' : 'poses'}`,
        subtitle:
          'Strike a pose or upload your favorite pics. Afterwards, send the link so they can add theirs!',
      };
    }
    if (boothStage === 'ready') {
      return {
        title: partnerAlreadyDone ? 'Match their poses!' : "You're both here!",
        subtitle: partnerAlreadyDone
          ? 'Their photos are already on the strip. Tap Start Together to snap your half!'
          : 'Look at each other on live video! Either of you can tap Start Together to run the 3-2-1 countdown at the same time.',
      };
    }
    return {
      title: activeLyricCue,
      subtitle: `Pose ${activeSlot + 1} of ${poseCount} · ♪ ${songTitle}`,
    };
  })();

  const renderPrimaryScreen2Action = (isMobileBar = false) => {
    const baseBtn = isMobileBar
      ? 'inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-bold shadow-md transition active:scale-95 disabled:opacity-45'
      : 'inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold shadow-md transition hover:-translate-y-0.5 hover:shadow-lg active:scale-95 disabled:opacity-45';

    if (boothStage === 'capturing') {
      return (
        <button
          type="button"
          onClick={handleCancelCapture}
          className={`${baseBtn} bg-[#8c2d25] text-white`}
        >
          <Square className="h-4 w-4 fill-current" />
          Stop Countdown
        </button>
      );
    }

    if (boothStage === 'waiting' || boothStage === 'halfReady') {
      return (
        <button
          type="button"
          onClick={handleCopyShareLink}
          className={`${baseBtn} bg-[#181615] text-white hover:bg-[#312d2b]`}
        >
          {copiedLink ? (
            <>
              <Check className="animate-badge-pop h-4 w-4 text-emerald-300" />
              Link Copied!
            </>
          ) : (
            <>
              <Link2 className="h-4 w-4" />
              Copy &amp; Send Link
            </>
          )}
        </button>
      );
    }

    if (boothStage === 'ready') {
      return (
        <button
          type="button"
          disabled={cameraStatus !== 'ready'}
          onClick={handleStartTogetherSession}
          className={`${baseBtn} bg-[#181615] text-white hover:bg-[#312d2b]`}
        >
          <Play className="h-4 w-4 fill-current" />
          Start Together! ({poseCount} {poseCount === 1 ? 'Pose' : 'Poses'})
        </button>
      );
    }

    // soloPrep
    return (
      <button
        type="button"
        disabled={cameraStatus !== 'ready'}
        onClick={() => runFullBoothSequence(true)}
        className={`${baseBtn} bg-[#181615] text-white hover:bg-[#312d2b]`}
      >
        <Camera className="h-4 w-4" />
        Snap My Half ({poseCount} {poseCount === 1 ? 'Pose' : 'Poses'})
      </button>
    );
  };

  return (
    <div className="relative min-h-[100dvh] bg-[#f6f2ed] text-[#181615]">
      {flashId > 0 && (
        <div
          key={flashId}
          className="animate-shutter-flash pointer-events-none fixed inset-0 z-50 bg-white"
        />
      )}

      {/* Clean Minimal Top Bar */}
      <header className="relative z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-8 sm:py-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setBoothStage('intro')}
              className="font-mono-meta text-xs font-medium tracking-wider text-[#5c5651] transition hover:text-[#181615]"
            >
              other half
            </button>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#181615]/12 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#4a4541]">
              {stepLabel}
            </span>
          </div>

          {boothStage !== 'intro' && (
            <div className="flex items-center gap-2">
              <span className="font-mono-meta hidden rounded-full bg-white/80 px-2.5 py-1 text-[10px] text-[#5c5651] ring-1 ring-[#181615]/10 sm:inline-flex">
                Room: {sessionCode}
              </span>
              <button
                type="button"
                onClick={handleResetSession}
                className="inline-flex items-center gap-1 rounded-full border border-[#181615]/15 bg-white px-3 py-1 text-[11px] font-medium text-[#5c5651] transition hover:border-[#181615] hover:text-[#181615] active:scale-95"
              >
                <RotateCcw className="h-3 w-3" />
                Start Over
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Friendly Toast */}
      {toast && (
        <div className="animate-badge-pop pointer-events-none fixed top-14 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-[#181615] px-4 py-2 text-xs font-medium text-white shadow-lg sm:right-6">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          {toast}
        </div>
      )}

      {/* =========================================================
          SCREEN 1 — WELCOME ('intro')
          ONLY 2 big animated choice cards + small "Have a Room Code?"
         ========================================================= */}
      {boothStage === 'intro' && (
        <main
          key="screen-welcome"
          className="animate-screen-in mx-auto flex min-h-[calc(100dvh-64px)] max-w-3xl flex-col justify-center px-4 py-6 sm:px-8 sm:py-10"
        >
          <div className="text-center">
            <div className="animate-float-accent mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-[#181615]/8">
              <Heart className="h-5 w-5 fill-rose-400 text-rose-500" />
            </div>

            <h1 className="text-3xl leading-[1.02] font-black tracking-tight text-[#181615] sm:text-5xl">
              Two halves, one photo strip
            </h1>

            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5c5651]">
              Take cute matching photobooth strips with your favorite person, no matter how far
              apart you are.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Choice Card 1: Live Video Booth */}
            <button
              type="button"
              onClick={handleStartLiveTogether}
              className="animate-card-up-1 group flex flex-col justify-between rounded-3xl border-2 border-[#181615] bg-[#181615] p-6 text-left text-white shadow-md transition-all duration-200 hover:-translate-y-1 hover:shadow-xl active:scale-95"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/14">
                    <Users className="h-5 w-5 text-white" />
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-semibold text-white/95">
                    Together Now
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-black tracking-tight sm:text-2xl">
                  Live Video Booth
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/75">
                  Hop on live video together and snap poses at the exact same time
                </p>
              </div>

              <div className="mt-6 flex items-center gap-2 border-t border-white/15 pt-4 text-xs font-bold text-white">
                <span>Start Live Booth</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </button>

            {/* Choice Card 2: Snap My Half & Send Link */}
            <button
              type="button"
              onClick={handleOpenSoloBooth}
              className="animate-card-up-2 group flex flex-col justify-between rounded-3xl border-2 border-[#181615]/14 bg-white p-6 text-left text-[#181615] shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#181615] hover:shadow-lg active:scale-95"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f6f2ed]">
                    <Camera className="h-5 w-5 text-[#181615]" />
                  </span>
                  <span className="rounded-full bg-[#f6f2ed] px-3 py-1 text-[10px] font-semibold text-[#5c5651]">
                    Anytime
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-black tracking-tight sm:text-2xl">
                  Snap My Half &amp; Send Link
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5c5651]">
                  Take or upload your pics first, send the link, and let them add theirs later
                </p>
              </div>

              <div className="mt-6 flex items-center gap-2 border-t border-[#181615]/10 pt-4 text-xs font-bold text-[#181615]">
                <span>Take My Pics First</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          </div>

          <div className="animate-card-up-3 mt-7 text-center">
            <button
              type="button"
              onClick={() => setIsJoinOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#5c5651] transition hover:bg-white hover:text-[#181615] active:scale-95"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Have a Room Code?
            </button>
          </div>
        </main>
      )}

      {/* =========================================================
          SCREEN 2 — LIVE CAPTURE BOOTH
          Continuous Dual Video Call + Strip Progress + ONE Primary Action + Tiny Setup Pill
          (Zero filters, borders, layouts, or note editors here)
         ========================================================= */}
      {isCaptureScreen && (
        <main
          key="screen-booth"
          className="animate-screen-in mx-auto flex min-h-[calc(100dvh-56px)] max-w-6xl flex-col px-4 pt-1 pb-3 md:block md:min-h-0 md:px-8 md:py-5"
        >
          <div className="flex flex-1 flex-col gap-4 md:grid md:grid-cols-[1.15fr_370px] md:items-start md:gap-8 lg:grid-cols-[1.2fr_390px] lg:gap-10">
            {/* LEFT / TOP STAGE: Continuous Two-Way Video Call + Controls */}
            <div className="flex flex-col gap-3.5">
              {/* Persistent Continuous Two-Way Video Call View */}
              <LiveVideoCall
                videoRef={videoRef}
                streamRef={streamRef}
                remoteStream={remoteStream}
                remoteFallbackFrame={remoteFallbackFrame}
                frameRatio={frameRatio}
                cameraStatus={cameraStatus}
                cameraError={cameraError}
                mirrorCamera={mirrorCamera}
                onToggleMirror={() => setMirrorCamera((v) => !v)}
                onToggleCamera={toggleCamera}
                onStartCamera={startCamera}
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled((v) => !v)}
                showAlignGrid={showAlignGrid}
                onToggleAlignGrid={() => setShowAlignGrid((v) => !v)}
                partnerOnline={partnerOnline}
                rtcStatus={rtcStatus}
                partnerAlreadyDone={partnerAlreadyDone}
                countdown={countdown}
                isAutoRunning={isAutoRunning}
                activeSlot={activeSlot}
                poseCount={poseCount}
                city1={city1}
                city2={city2}
                modeLabel={boothStage === 'soloPrep' ? 'solo' : 'live'}
              />

              {/* Clear Friendly Guidance + Primary Action (Desktop inline; Mobile shows in sticky bottom bar below) */}
              <div className="rounded-2xl border border-[#181615]/10 bg-white/90 p-4 shadow-2xs sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h1
                      key={screen2Copy.title}
                      className="animate-lyric-in text-lg font-black tracking-tight text-[#181615] sm:text-2xl"
                    >
                      {screen2Copy.title}
                    </h1>
                    <p className="mt-1 text-xs leading-relaxed text-[#5c5651] sm:text-sm">
                      {screen2Copy.subtitle}
                    </p>
                  </div>

                  {!isAutoRunning && (
                    <button
                      type="button"
                      onClick={() => setBoothStage('intro')}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#181615]/12 bg-[#faf8f6] px-2.5 py-1 text-[11px] font-medium text-[#5c5651] transition hover:text-[#181615] active:scale-95"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      Back
                    </button>
                  )}
                </div>

                {/* Share URL Pill when Waiting / HalfReady */}
                {(boothStage === 'waiting' || boothStage === 'halfReady') && (
                  <div className="mt-3 space-y-2">
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#181615]/12 bg-[#faf8f6] px-3 py-2 text-xs text-[#4a4541] transition hover:border-[#181615]"
                    >
                      <span className="font-mono-meta truncate text-[11px]">{shareUrl}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#181615]">
                        {copiedLink ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {boothStage === 'waiting' ? (
                        <button
                          type="button"
                          onClick={handleOpenSoloBooth}
                          className="text-xs font-semibold text-[#5c5651] underline-offset-4 hover:text-[#181615] hover:underline"
                        >
                          Don&apos;t want to wait? Snap My Half First →
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (soundEnabled) playPrinterSound();
                            setBoothStage('reveal');
                          }}
                          className="text-xs font-semibold text-[#5c5651] underline-offset-4 hover:text-[#181615] hover:underline"
                        >
                          Peek at Strip Reveal Now →
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Desktop Primary Action Button */}
                <div className="mt-4 hidden md:block">{renderPrimaryScreen2Action(false)}</div>

                {/* Compact Pre-Capture Frame Setup Bar (Waiting, SoloPrep, Ready) */}
                {(boothStage === 'waiting' ||
                  boothStage === 'soloPrep' ||
                  boothStage === 'ready') && (
                  <div className="mt-3.5 space-y-2.5 border-t border-[#181615]/8 pt-3.5">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#181615]">
                            How Many Poses?
                          </span>
                          <span className="text-[10px] text-[#6c6560]">
                            {poseCount * 2} photos total
                          </span>
                        </div>
                        <div className="mt-1 grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => handleChangePoseCount(num)}
                              className={`min-h-[34px] cursor-pointer rounded-lg text-xs font-bold transition active:scale-95 ${
                                poseCount === num
                                  ? 'bg-[#181615] text-white'
                                  : 'bg-[#f6f2ed] text-[#4a4541] hover:bg-[#eae4de]'
                              }`}
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[11px] font-bold text-[#181615]">
                          Photo Shape (Ratio)
                        </span>
                        <div className="mt-1 grid grid-cols-5 gap-1">
                          {FRAME_RATIOS.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setFrameRatio(r.id)}
                              className={`min-h-[34px] cursor-pointer rounded-lg text-[10px] font-bold transition active:scale-95 ${
                                frameRatio === r.id
                                  ? 'bg-[#181615] text-white'
                                  : 'bg-[#f6f2ed] text-[#4a4541] hover:bg-[#eae4de]'
                              }`}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Tiny Collapsible Pill for Names */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowQuickSetup((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f6f2ed] px-3 py-1 text-[11px] font-semibold text-[#4a4541] transition hover:bg-[#ebe5dd] hover:text-[#181615] active:scale-95"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>
                          Names: {city1 || 'YOU'} &amp; {city2 || 'THEM'}
                        </span>
                        <ChevronDown
                          className={`h-3 w-3 transition-transform duration-200 ${
                            showQuickSetup ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {showQuickSetup && (
                        <div className="animate-stage-in mt-2.5 grid grid-cols-2 gap-2.5 rounded-xl border border-[#181615]/10 bg-[#faf8f6] p-3">
                          <label className="block">
                            <span className="text-[11px] font-semibold text-[#4a4541]">
                              Your Name
                            </span>
                            <input
                              type="text"
                              value={city1}
                              maxLength={14}
                              placeholder="YOU"
                              onChange={(e) => {
                                markDirty();
                                setCity1(e.target.value);
                              }}
                              className="mt-1 w-full rounded-lg border border-[#181615]/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#181615] focus:border-[#181615] focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[11px] font-semibold text-[#4a4541]">
                              Their Name
                            </span>
                            <input
                              type="text"
                              value={city2}
                              maxLength={14}
                              placeholder="THEM"
                              onChange={(e) => {
                                markDirty();
                                setCity2(e.target.value);
                              }}
                              className="mt-1 w-full rounded-lg border border-[#181615]/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#181615] focus:border-[#181615] focus:outline-none"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT / BOTTOM: Clean Strip Progress Preview */}
            <div className="pb-2 md:pb-0">
              <PhotoStrip
                mode="booth"
                leftPhotos={leftPhotos}
                rightPhotos={rightPhotos}
                leftFilters={leftFilters}
                rightFilters={rightFilters}
                globalFilter={globalFilter}
                poseCount={poseCount}
                layoutId={layoutId}
                frameRatio={frameRatio}
                collageRatio={collageRatio}
                frameTheme={frameTheme}
                showTitle={showTitle}
                stripTitle={stripTitle}
                captionMode={captionMode}
                leftNote={leftNote}
                rightNote={rightNote}
                activeRole={activeRole}
                activeSlot={activeSlot}
                retakingSlot={retakingSlot}
                onSelectSlot={setActiveSlot}
                onStartRetake={(idx) => {
                  setActiveSlot(idx);
                  setRetakingSlot(idx);
                }}
                onCancelRetake={() => setRetakingSlot(null)}
                onUploadSingleSlot={handleUploadSingleSlot}
                onUploadMultiple={handleUploadMultiple}
                isAutoRunning={isAutoRunning}
                onSingleShot={handleSingleShot}
                cameraStatus={cameraStatus}
                city1={city1}
                city2={city2}
                songLyric={songLyric}
                dateLabel={dateLabel}
              />
            </div>
          </div>

          {/* Mobile Thumb-Friendly Sticky Bottom Action Bar (< 768px) */}
          <div className="sticky bottom-0 z-30 -mx-4 mt-auto border-t border-[#181615]/10 bg-[#f6f2ed]/95 px-4 py-3 backdrop-blur-md md:hidden">
            {renderPrimaryScreen2Action(true)}
          </div>
        </main>
      )}

      {/* =========================================================
          SCREEN 3 — STRIP REVEAL ('reveal')
          Animated printout reveal + Download Strip (PNG) + Customize Style + Retake
         ========================================================= */}
      {boothStage === 'reveal' && (
        <main
          key="screen-reveal"
          className="animate-screen-in mx-auto flex min-h-[calc(100dvh-64px)] max-w-5xl flex-col justify-between px-4 py-4 sm:px-8 sm:py-8 md:justify-center"
        >
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_360px] md:gap-10">
            {/* Animated Dispenser Reveal */}
            <div className="order-1">
              <DispenserStage
                activeRole={activeRole}
                leftPhotos={leftPhotos}
                rightPhotos={rightPhotos}
                leftFilters={leftFilters}
                rightFilters={rightFilters}
                leftCaptions={leftCaptions}
                rightCaptions={rightCaptions}
                globalFilter={globalFilter}
                poseCount={poseCount}
                layoutId={layoutId}
                frameRatio={frameRatio}
                frameTheme={frameTheme}
                captionMode={captionMode}
                leftNote={leftNote}
                rightNote={rightNote}
                city1={city1}
                city2={city2}
                songTitle={songTitle}
                songLyric={songLyric}
                stripTitle={stripTitle}
                showTitle={showTitle}
                dateLabel={dateLabel}
              />
            </div>

            {/* Celebration Copy & Two Clear Buttons + Retake */}
            <div className="animate-stage-in order-2 text-center md:text-left">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Sparkles className="h-3.5 w-3.5" />
                Strip Printed!
              </span>

              <h1 className="mt-3 text-3xl leading-[1.02] font-black tracking-tight text-[#181615] sm:text-4xl">
                Your photo strip is ready!
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-[#5c5651]">
                Save your finished strip right now, or customize the film look, borders, and notes
                first.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleDownloadPng}
                  className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#181615] bg-white px-6 text-sm font-bold text-[#181615] shadow-xs transition hover:-translate-y-0.5 hover:bg-[#faf8f6] hover:shadow-md active:scale-95 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {isExporting ? 'Saving PNG...' : 'Download Strip (PNG)'}
                </button>

                {/* Highlight Centerpiece Card: Create Video Reel */}
                <button
                  type="button"
                  onClick={() => {
                    setOpenTabSignal({ tab: 'reel', seq: Date.now() });
                    setBoothStage('customize');
                  }}
                  className="btn-sheen group flex min-h-[58px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-[#181615] px-5 py-3.5 text-left text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#2a2624] hover:shadow-xl active:scale-[0.98]"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-300/20 text-amber-200">
                      <Clapperboard className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black tracking-tight">
                          Create Video Reel ✨
                        </span>
                        <span className="rounded-full bg-amber-200/20 px-2 py-0.5 text-[9px] font-bold tracking-wider text-amber-200 uppercase">
                          ANIMATED REEL
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-white/75">
                        Turn your couple pairs into an animated slide video
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-amber-200 transition-transform group-hover:translate-x-1" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpenTabSignal({ tab: 'filters', seq: Date.now() });
                    setBoothStage('customize');
                  }}
                  className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#181615]/15 bg-white px-6 text-sm font-bold text-[#3c3734] transition hover:-translate-y-0.5 hover:border-[#181615] hover:text-[#181615] active:scale-95"
                >
                  <Palette className="h-4 w-4" />
                  Customize Style →
                </button>

                <button
                  type="button"
                  onClick={handleRetakeFromReveal}
                  className="mt-1 inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 self-center rounded-full px-4 text-xs font-semibold text-[#5c5651] transition hover:bg-white hover:text-[#181615] active:scale-95 md:self-start"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retake Photos
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* =========================================================
          SCREEN 4 — CUSTOMIZE & SHARE ('customize')
          Live Styled Strip Preview + Clean Horizontal Pill Tabs + Download PNG & Copy Share Link
         ========================================================= */}
      {boothStage === 'customize' && (
        <main
          key="screen-customize"
          className="animate-screen-in mx-auto flex min-h-[calc(100dvh-56px)] max-w-6xl flex-col px-4 pt-1 pb-3 md:block md:min-h-0 md:px-8 md:py-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setBoothStage('reveal')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4a4541] transition hover:border-[#181615] hover:text-[#181615] active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Reveal
            </button>

            <button
              type="button"
              onClick={handleRetakeFromReveal}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#5c5651] transition hover:bg-white hover:text-[#181615] active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-6 md:grid md:grid-cols-[minmax(320px,440px)_1fr] md:items-start md:gap-10">
            {/* LEFT: Live Styled Strip Preview */}
            <div className="md:sticky md:top-6">
              <PhotoStrip
                mode="customize"
                leftPhotos={leftPhotos}
                rightPhotos={rightPhotos}
                leftFilters={leftFilters}
                rightFilters={rightFilters}
                leftCaptions={leftCaptions}
                rightCaptions={rightCaptions}
                selectedCaptionTarget={selectedCaptionTarget}
                selectedFilterTarget={selectedFilterTarget}
                onSelectPhotoSlot={(target) => {
                  setSelectedCaptionTarget(target);
                  setSelectedFilterTarget({ ...target, fromStripTap: true });
                }}
                onSelectCaptionTarget={(target) => {
                  setSelectedCaptionTarget(target);
                  setSelectedFilterTarget({ ...target, fromStripTap: false });
                  setTabSwitchSignal((s) => s + 1);
                }}
                globalFilter={globalFilter}
                poseCount={poseCount}
                layoutId={layoutId}
                frameRatio={frameRatio}
                collageRatio={collageRatio}
                frameTheme={frameTheme}
                showTitle={showTitle}
                stripTitle={stripTitle}
                captionMode={captionMode}
                leftNote={leftNote}
                rightNote={rightNote}
                activeRole={activeRole}
                activeSlot={activeSlot}
                retakingSlot={null}
                isAutoRunning={false}
                city1={city1}
                city2={city2}
                songLyric={songLyric}
                dateLabel={dateLabel}
              />
            </div>

            {/* RIGHT: Customize Controls (Pill Tabs) + Share/Download Actions */}
            <div className="space-y-4 pb-4 md:pb-0">
              <div>
                <h1 className="text-2xl font-black tracking-tight text-[#181615] sm:text-3xl">
                  Style your strip
                </h1>
                <p className="mt-1 text-xs text-[#5c5651] sm:text-sm">
                  Switch film colors, pick cute borders, and add your names or a sweet note.
                </p>
              </div>

              <EditorialDetails
                activeRole={activeRole}
                onSwitchRole={(nextRole) => {
                  setActiveRole(nextRole);
                  setActiveSlot(0);
                }}
                poseCount={poseCount}
                onChangePoseCount={handleChangePoseCount}
                layoutId={layoutId}
                onChangeLayoutId={(val) => setLayoutId(val)}
                frameRatio={frameRatio}
                onChangeFrameRatio={(val) => setFrameRatio(val)}
                collageRatio={collageRatio}
                onChangeCollageRatio={(val) => setCollageRatio(val)}
                frameThemeValue={frameTheme}
                onChangeFrameTheme={(val) => setFrameTheme(val)}
                showTitle={showTitle}
                onChangeShowTitle={(val) => setShowTitle(val)}
                stripTitle={stripTitle}
                onChangeStripTitle={(val) => setStripTitle(val)}
                captionMode={captionMode}
                onChangeCaptionMode={(val) => setCaptionMode(val)}
                leftNote={leftNote}
                onChangeLeftNote={(val) => setLeftNote(val)}
                rightNote={rightNote}
                onChangeRightNote={(val) => setRightNote(val)}
                globalFilter={globalFilter}
                onApplyGlobalFilter={handleChangeGlobalFilter}
                onChangeSlotFilter={handleChangeSlotFilter}
                city1={city1}
                onChangeCity1={(val) => {
                  markDirty();
                  setCity1(val);
                }}
                city2={city2}
                onChangeCity2={(val) => {
                  markDirty();
                  setCity2(val);
                }}
                songTitle={songTitle}
                onChangeSongTitle={(val) => {
                  markDirty();
                  setSongTitle(val);
                }}
                songLyric={songLyric}
                onChangeSongLyric={(val) => {
                  markDirty();
                  setSongLyric(val);
                }}
                leftPhotos={leftPhotos}
                rightPhotos={rightPhotos}
                leftFilters={leftFilters}
                rightFilters={rightFilters}
                leftCaptions={leftCaptions}
                rightCaptions={rightCaptions}
                onChangeSlotCaption={handleChangeSlotCaption}
                selectedCaptionTarget={selectedCaptionTarget}
                onSelectCaptionTarget={setSelectedCaptionTarget}
                selectedFilterTarget={selectedFilterTarget}
                onSelectFilterTarget={(target) =>
                  setSelectedFilterTarget({ ...target, fromStripTap: false })
                }
                couplePairs={couplePairs}
                onChangeCouplePairs={(nextPairs) => {
                  setPairsCustomized(true);
                  setCouplePairs(nextPairs);
                }}
                onResetCouplePairs={() => {
                  setPairsCustomized(false);
                  setCouplePairs(buildDefaultCouplePairs(poseCount));
                  showToast('Couple pairs reset to default match!');
                }}
                reelRatio={reelRatio}
                onChangeReelRatio={setReelRatio}
                directionMode={directionMode}
                onChangeDirectionMode={setDirectionMode}
                customPattern={customPattern}
                onChangeCustomPattern={setCustomPattern}
                dateLabel={dateLabel}
                onNotify={showToast}
                tabSwitchSignal={tabSwitchSignal}
                openTabSignal={openTabSignal}
              />

              {/* Desktop Download & Copy Share Link */}
              <div className="hidden grid-cols-2 gap-3 pt-1 md:grid">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleDownloadPng}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#181615] px-5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#312d2b] hover:shadow-lg active:scale-95 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {isExporting ? 'Saving PNG...' : 'Download PNG'}
                </button>

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-[#181615] bg-white px-5 text-sm font-bold text-[#181615] transition hover:-translate-y-0.5 hover:bg-[#faf8f6] active:scale-95"
                >
                  {copiedLink ? (
                    <>
                      <Check className="animate-badge-pop h-4 w-4 text-emerald-600" />
                      Link Copied!
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4" />
                      Copy Share Link
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Sticky Bottom Action Bar for Screen 4 */}
          <div className="sticky bottom-0 z-30 -mx-4 mt-auto grid grid-cols-2 gap-2.5 border-t border-[#181615]/10 bg-[#f6f2ed]/95 px-4 py-3 backdrop-blur-md md:hidden">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPng}
              className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl bg-[#181615] px-4 text-xs font-bold text-white shadow-md transition active:scale-95 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {isExporting ? 'Saving...' : 'Download PNG'}
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#181615] bg-white px-4 text-xs font-bold text-[#181615] transition active:scale-95"
            >
              {copiedLink ? (
                <>
                  <Check className="animate-badge-pop h-4 w-4 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4" />
                  Copy Link
                </>
              )}
            </button>
          </div>
        </main>
      )}

      <JoinCodeModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        onJoinCode={handleJoinCode}
      />
    </div>
  );
}
