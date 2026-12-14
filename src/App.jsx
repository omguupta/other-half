import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Download,
  KeyRound,
  Link2,
  Music,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import { PhotoStrip } from './components/PhotoStrip';
import { DispenserStage } from './components/DispenserStage';
import { EditorialDetails, SONG_PRESETS } from './components/EditorialDetails';
import { JoinCodeModal } from './components/JoinCodeModal';
import {
  captureVideoFrame,
  exportStripPng,
  getDefaultLayoutForCount,
  processUploadedImage,
} from './utils/imageProcessing';
import { playCountdownBeep, playPrinterSound, playShutterSound } from './utils/audio';
import {
  buildShareableUrl,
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

export default function App() {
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
  const handledCoCaptureIdsRef = useRef(new Set());
  const cancelAutoRef = useRef(false);
  const [cameraStatus, setCameraStatus] = useState('initializing');
  const [cameraError, setCameraError] = useState('');
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [countdown, setCountdown] = useState(null);
  const [isAutoRunning, setIsAutoRunning] = useState(false);

  const [remoteStream, setRemoteStream] = useState(null);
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
  const leftFiltersRef = useRef(leftFilters);
  leftFiltersRef.current = leftFilters;
  const rightFiltersRef = useRef(rightFilters);
  rightFiltersRef.current = rightFilters;
  const leftNoteRef = useRef(leftNote);
  leftNoteRef.current = leftNote;
  const rightNoteRef = useRef(rightNote);
  rightNoteRef.current = rightNote;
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
    setCameraStatus('initializing');
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('error');
      setCameraError('Webcam not supported.');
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
        err?.name === 'NotAllowedError' ? 'Camera access blocked.' : 'No camera found.'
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

  useEffect(() => {
    startCamera();
    return () => {
      cancelAutoRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [startCamera]);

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
        setBoothStage('dispensing');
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
        applyLoadedSession(session, `Connected to ${session.code}`);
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
      setBoothStage('dispensing');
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
    const otherCol = (
      activeRoleRef.current === 'left' ? rightPhotosRef.current : leftPhotosRef.current
    ).slice(0, poseCount);

    if (otherCol.every(Boolean)) {
      if (soundEnabled) playPrinterSound();
      setBoothStage('dispensing');
    } else {
      const shareUrl = buildShareableUrl(sessionCode);
      window.history.replaceState(null, '', shareUrl);
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2600);
        showToast('Your half is ready & link copied!');
      } catch {
        showToast('Your half is ready — send the link!');
      }
      setBoothStage('halfReady');
    }
  }, [persistSessionNow, poseCount, soundEnabled, sessionCode, showToast]);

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
        poseCount
      );
      const nextEmpty = current.findIndex((p) => !p);
      if (nextEmpty !== -1) {
        setActiveSlot(nextEmpty);
      }
    },
    [poseCount, setPhotoAtSlot]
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
    async (startFromEmptyOnly = true, syncStartEpoch = Date.now()) => {
      if (cameraStatusRef.current !== 'ready' || isAutoRunningRef.current) return;
      cancelAutoRef.current = false;
      setIsAutoRunning(true);
      setBoothStage('capturing');

      const cues = getCuesForCurrentSong();
      setActiveLyricCue(cues[0]);

      if (syncStartEpoch > Date.now()) {
        await sleepUntil(syncStartEpoch);
      }

      const slotIndices = Array.from({ length: poseCount }, (_, i) => i);
      const currentCol =
        activeRoleRef.current === 'left' ? leftPhotosRef.current : rightPhotosRef.current;
      const emptyIndices = slotIndices.filter((i) => !currentCol[i]);
      const queue = startFromEmptyOnly && emptyIndices.length > 0 ? emptyIndices : slotIndices;

      const poseDurationMs = 3 * 800 + 650;

      for (let i = 0; i < queue.length; i++) {
        if (cancelAutoRef.current) break;
        const slotIdx = queue[i];
        const poseStartEpoch = syncStartEpoch + i * poseDurationMs;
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
    [getCuesForCurrentSong, poseCount, runSingleCountdownAndSnap, handleMyHalfCompleted, partnerOnline]
  );

  const executeCoCaptureEvent = useCallback(
    async (payload) => {
      if (!payload?.eventId) return;
      if (handledCoCaptureIdsRef.current.has(payload.eventId)) return;
      handledCoCaptureIdsRef.current.add(payload.eventId);

      if (isAutoRunningRef.current) return;
      const myCol = (
        activeRoleRef.current === 'left' ? leftPhotosRef.current : rightPhotosRef.current
      ).slice(0, poseCount);
      if (
        (boothStageRef.current === 'dispensing' || boothStageRef.current === 'halfReady') &&
        myCol.every(Boolean)
      ) {
        return;
      }

      if (payload.mode === 'session') {
        await runFullBoothSequence(true, payload.startAt || Date.now());
      }
    },
    [poseCount, runFullBoothSequence]
  );

  useEffect(() => {
    if (!hydrated || !sessionCode) return;

    setRemoteStream(null);
    setPartnerOnline(false);
    setRtcStatus('waiting');

    const room = createLivePartnerRoom(sessionCode, {
      role: activeRole,
      getLocalStream: () => streamRef.current,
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
      },
      onRtcStatusChange: (status) => {
        setRtcStatus(status);
      },
      onCoCaptureTrigger: (payload) => {
        executeCoCaptureEvent(payload);
      },
    });

    liveRoomRef.current = room;

    return () => {
      room.destroy();
      if (liveRoomRef.current === room) {
        liveRoomRef.current = null;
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
        showToast('Invite link copied — send it to your other half!');
      } catch {
        // Optional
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
      showToast('Invite link copied!');
    } catch {
      showToast('Copy link from the box below.');
    }
  };

  const handleStartTogetherSession = () => {
    if (cameraStatus !== 'ready' || countdown !== null || isAutoRunning) return;
    const payload = {
      eventId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mode: 'session',
      initiatedBy: activeRole,
      startAt: Date.now() + 400,
    };
    liveRoomRef.current?.sendCoCapture(payload);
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

  const handleChangeSlotFilter = (role, index, nextFilter) => {
    if (role === 'left') {
      const next = [...leftFiltersRef.current];
      next[index] = nextFilter;
      leftFiltersRef.current = next;
      setLeftFilters(next);
    } else {
      const next = [...rightFiltersRef.current];
      next[index] = nextFilter;
      rightFiltersRef.current = next;
      setRightFilters(next);
    }
  };

  const handleChangeGlobalFilter = (nextFilter) => {
    markDirty();
    setGlobalFilter(nextFilter);
    const all4 = [nextFilter, nextFilter, nextFilter, nextFilter];
    leftFiltersRef.current = all4;
    rightFiltersRef.current = all4;
    setLeftFilters(all4);
    setRightFilters(all4);
  };

  const handleChangePoseCount = (nextCount) => {
    const clamped = Math.max(1, Math.min(4, Number(nextCount) || 4));
    setPoseCount(clamped);
    setLayoutId(getDefaultLayoutForCount(clamped));
    setActiveSlot((prev) => (prev >= clamped ? 0 : prev));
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
      showToast('Could not load that image file.');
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
      return { ok: false, message: `Supabase error: ${error.message}` };
    }
    if (!session) {
      return {
        ok: false,
        message: `No booth found for "${clean}". Ask them to share their invite link first.`,
      };
    }

    const shareUrl = buildShareableUrl(session.code);
    window.history.replaceState(null, '', shareUrl);
    applyLoadedSession(session, `Joined ${clean}`);
    return { ok: true };
  };

  const handleResetSession = () => {
    const freshCode = generateSessionCode();
    const empty4 = [null, null, null, null];
    const bw4 = ['bw', 'bw', 'bw', 'bw'];
    setSessionCode(freshCode);
    leftPhotosRef.current = empty4;
    rightPhotosRef.current = empty4;
    leftFiltersRef.current = bw4;
    rightFiltersRef.current = bw4;
    setLeftPhotos(empty4);
    setRightPhotos(empty4);
    setLeftFilters(bw4);
    setRightFilters(bw4);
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
    showToast(`Fresh booth ${freshCode}`);
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      const exportLeftPhotos =
        activeRole === 'right' ? rightPhotosRef.current : leftPhotosRef.current;
      const exportRightPhotos =
        activeRole === 'right' ? leftPhotosRef.current : rightPhotosRef.current;
      const exportLeftFilters =
        activeRole === 'right' ? rightFiltersRef.current : leftFiltersRef.current;
      const exportRightFilters =
        activeRole === 'right' ? leftFiltersRef.current : rightFiltersRef.current;
      const exportLeftNote = activeRole === 'right' ? rightNoteRef.current : leftNoteRef.current;
      const exportRightNote = activeRole === 'right' ? leftNoteRef.current : rightNoteRef.current;

      const pngUrl = await exportStripPng({
        leftPhotos: exportLeftPhotos,
        rightPhotos: exportRightPhotos,
        leftFilters: exportLeftFilters,
        rightFilters: exportRightFilters,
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
      showToast('High-res strip downloaded!');
    } catch {
      showToast('Could not export PNG.');
    } finally {
      setIsExporting(false);
    }
  };

  const shareUrl = buildShareableUrl(sessionCode);
  const partnerColSlice = (activeRole === 'left' ? rightPhotos : leftPhotos).slice(0, poseCount);
  const partnerAlreadyDone = partnerColSlice.every(Boolean);

  return (
    <div className="relative min-h-screen bg-[#f6f2ed] text-[#181615]">
      {flashId > 0 && (
        <div
          key={flashId}
          className="animate-shutter-flash pointer-events-none fixed inset-0 z-50 bg-white"
        />
      )}

      {/* Minimal Top Bar */}
      <header className="relative z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={() => setBoothStage('intro')}
            className="font-mono-meta text-xs tracking-wider text-[#5c5651] hover:text-[#181615]"
          >
            other half
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsJoinOpen(true)}
              className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3 py-1 text-[9px] tracking-[0.14em] text-[#3c3734] uppercase transition hover:border-[#181615]"
            >
              <KeyRound className="h-2.5 w-2.5" />
              Join Code
            </button>

            {boothStage !== 'intro' && (
              <button
                type="button"
                onClick={handleResetSession}
                className="font-mono-meta inline-flex items-center gap-1 rounded-full border border-[#181615]/15 bg-white px-3 py-1 text-[9px] tracking-[0.14em] text-[#5c5651] uppercase transition hover:border-[#181615] hover:text-[#181615]"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Start Over
              </button>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div className="pointer-events-none fixed top-16 right-6 z-50 rounded-full bg-[#181615] px-4 py-2 text-[11px] tracking-wide text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* STEP 1: CLEAN 2-OPTION WELCOME SCREEN */}
      {boothStage === 'intro' ? (
        <main
          key="welcome-screen"
          className="animate-screen-in mx-auto flex min-h-[calc(100vh-76px)] max-w-3xl flex-col justify-center px-5 py-8 sm:px-8"
        >
          <div className="text-center">
            <span className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#181615]/12 bg-white px-3.5 py-1 text-[9px] tracking-[0.18em] text-[#5c5651] uppercase">
              <Sparkles className="h-3 w-3 fill-[#181615] text-[#181615]" />
              Step 1 of 3 · Choose How To Start
            </span>

            <h1 className="mt-4 text-4xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase sm:text-5xl">
              TWO HALVES,
              <br />
              ONE PHOTO STRIP
            </h1>

            <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#5c5651] sm:text-sm">
              Partner, sibling, best friend, or family — make a matching photo strip together from
              anywhere. Pick one option below to begin:
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* OPTION 1 CARD */}
            <button
              type="button"
              onClick={handleStartLiveTogether}
              className="animate-card-up-1 group flex flex-col justify-between rounded-2xl border-2 border-[#181615] bg-[#181615] p-6 text-left text-white shadow-md transition-all duration-200 hover:-translate-y-1 hover:shadow-xl active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/12">
                    <Users className="h-5 w-5 text-white" />
                  </span>
                  <span className="font-mono-meta rounded-full bg-white/15 px-2.5 py-0.5 text-[8px] tracking-[0.16em] uppercase">
                    Both Online Now
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-black tracking-tight uppercase">
                  1. Live Photo Together
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-white/75">
                  Dono ek saath camera par aao, live ek-doosre ko dekho, aur{' '}
                  <span className="font-semibold text-white">3-2-1</span> countdown par saath
                  poses click karo.
                </p>
              </div>

              <div className="mt-6 border-t border-white/15 pt-4">
                <p className="font-mono-meta text-[9px] tracking-[0.1em] text-white/60 uppercase">
                  Link bhejo → Live camera → Saath click
                </p>
                <div className="font-mono-meta mt-2.5 inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.16em] text-white uppercase">
                  Choose Live Booth
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </button>

            {/* OPTION 2 CARD */}
            <button
              type="button"
              onClick={handleOpenSoloBooth}
              className="animate-card-up-2 group flex flex-col justify-between rounded-2xl border-2 border-[#181615]/15 bg-white p-6 text-left text-[#181615] shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#181615] hover:shadow-lg active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f6f2ed]">
                    <Camera className="h-5 w-5 text-[#181615]" />
                  </span>
                  <span className="font-mono-meta rounded-full bg-[#f6f2ed] px-2.5 py-0.5 text-[8px] tracking-[0.16em] text-[#5c5651] uppercase">
                    At Your Own Time
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-black tracking-tight uppercase">
                  2. Snap My Half &amp; Send Link
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#5c5651]">
                  Pehle tum apni photos click (ya upload) karo, phir link copy karke bhej do —
                  wo apni photos jod kar strip poori kar denge.
                </p>
              </div>

              <div className="mt-6 border-t border-[#181615]/10 pt-4">
                <p className="font-mono-meta text-[9px] tracking-[0.1em] text-[#7c756f] uppercase">
                  Apni pics lo → Link bhejo → Strip ready
                </p>
                <div className="font-mono-meta mt-2.5 inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.16em] text-[#181615] uppercase">
                  Snap My Half First
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </button>
          </div>

          <div className="animate-card-up-3 mt-6 text-center">
            <button
              type="button"
              onClick={() => setIsJoinOpen(true)}
              className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.12em] text-[#5c5651] uppercase underline-offset-4 hover:text-[#181615] hover:underline"
            >
              <KeyRound className="h-3 w-3" />
              Kisi ne code bheja hai? Enter Room Code
            </button>
          </div>
        </main>
      ) : boothStage === 'dispensing' ? (
        /* STEP 3: PRINTED STRIP & CUSTOMIZATION STUDIO */
        <main
          key="studio-screen"
          className="animate-screen-in relative z-10 mx-auto max-w-6xl px-5 py-4 sm:px-8 sm:py-6"
        >
          <div className="grid w-full grid-cols-1 items-start gap-8 sm:grid-cols-[260px_1fr] lg:grid-cols-[270px_1fr_290px] lg:gap-8">
            <div className="order-1 sm:col-start-2 lg:col-start-1 lg:sticky lg:top-6">
              <div className="animate-stage-in">
                <span className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3 py-1 text-[8px] tracking-[0.16em] text-[#5c5651] uppercase">
                  Step 3 of 3 · Save &amp; Style
                </span>
                <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase sm:text-4xl">
                  YOUR STRIP
                  <br />
                  IS READY
                </h1>
                <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-[#5c5651]">
                  Niche se high-res photo download karo, ya right panel mein filter, frame aur
                  notes badal kar save karo.
                </p>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleDownloadPng}
                  className="font-mono-meta mt-5 inline-flex w-full max-w-[250px] items-center justify-center gap-2 rounded bg-[#181615] px-5 py-3 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {isExporting ? 'EXPORTING...' : '1. DOWNLOAD PNG'}
                </button>

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="font-mono-meta mt-2.5 inline-flex w-full max-w-[250px] items-center justify-center gap-2 rounded border border-[#181615]/20 bg-white px-4 py-2.5 text-[9px] font-medium tracking-[0.14em] text-[#181615] uppercase hover:border-[#181615]"
                >
                  <Link2 className="h-3 w-3" />
                  {copiedLink ? 'LINK COPIED!' : '2. COPY SHARE LINK'}
                </button>
              </div>
            </div>

            <div className="order-2 sm:col-start-1 sm:row-span-2 lg:col-start-2 lg:row-span-1">
              <DispenserStage
                activeRole={activeRole}
                leftPhotos={leftPhotos}
                rightPhotos={rightPhotos}
                leftFilters={leftFilters}
                rightFilters={rightFilters}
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
                onRetakeAll={() =>
                  setBoothStage(
                    partnerAlreadyDone ? 'ready' : partnerOnline ? 'ready' : 'soloPrep'
                  )
                }
              />
            </div>

            <div className="order-3 sm:col-start-2 lg:col-start-3">
              <div className="mb-2.5 rounded-xl border border-[#181615]/10 bg-white/80 px-3.5 py-2.5">
                <p className="font-mono-meta text-[9px] font-medium tracking-[0.14em] text-[#181615] uppercase">
                  Customize Look (Optional)
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#5c5651]">
                  Yahan se film color, border frame, aur dono ke naam/notes badal sakte ho.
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
              />
            </div>
          </div>
        </main>
      ) : (
        /* STEP 2: CLEAN FOCUSED CAPTURE BOOTH (NO 20-BUTTON CLUTTER) */
        <main
          key="booth-screen"
          className="animate-screen-in relative z-10 mx-auto max-w-4xl px-5 py-4 sm:px-8 sm:py-6"
        >
          <div className="grid w-full grid-cols-1 items-start gap-8 md:grid-cols-[310px_1fr] md:gap-10">
            {/* LEFT CLEAR STEP-BY-STEP GUIDE */}
            <div className="order-1 md:sticky md:top-6">
              {!isAutoRunning && (
                <button
                  type="button"
                  onClick={() => setBoothStage('intro')}
                  className="font-mono-meta mb-3 inline-flex items-center gap-1.5 text-[9px] tracking-[0.14em] text-[#5c5651] uppercase hover:text-[#181615]"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Change Mode
                </button>
              )}

              {boothStage === 'soloPrep' && (
                <div key="stage-solo-prep" className="animate-stage-in">
                  <span className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3 py-1 text-[8px] tracking-[0.16em] text-[#5c5651] uppercase">
                    Step 2 of 3 · Your Half
                  </span>
                  <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase">
                    SNAP YOUR
                    <br />
                    {poseCount} POSES
                  </h1>

                  <div className="mt-3 rounded-xl border border-[#181615]/10 bg-white p-3.5 text-xs leading-relaxed text-[#5c5651]">
                    <p className="font-mono-meta text-[9px] font-medium tracking-[0.12em] text-[#181615] uppercase">
                      Kaise kaam karega:
                    </p>
                    <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px]">
                      <li>Camera mein frame set karo (ya photo upload karo).</li>
                      <li>
                        <strong>Start Countdown</strong> dabao — {poseCount} poses click hongi.
                      </li>
                      <li>Link copy karke bhej do taaki wo apni half jod sakein.</li>
                    </ol>
                  </div>

                  <button
                    type="button"
                    disabled={cameraStatus !== 'ready'}
                    onClick={() => runFullBoothSequence(true)}
                    className="font-mono-meta mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-[#181615] px-5 py-3.5 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98] disabled:opacity-40"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    START COUNTDOWN ({poseCount} POSES)
                  </button>
                </div>
              )}

              {boothStage === 'waiting' && (
                <div key="stage-waiting" className="animate-stage-in">
                  <span className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3 py-1 text-[8px] tracking-[0.16em] text-[#5c5651] uppercase">
                    Step 2 of 3 · Invite Partner
                  </span>
                  <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase">
                    SEND LINK
                    <br />
                    TO JOIN
                  </h1>

                  <div className="mt-3 rounded-xl border border-[#181615]/10 bg-white p-3.5 text-xs leading-relaxed text-[#5c5651]">
                    <ol className="list-decimal space-y-1 pl-4 text-[11px]">
                      <li>Neeche button se invite link copy karke unhe bhejo.</li>
                      <li>Is page ko khula rakho — link kholte hi wo screen par aa jayenge.</li>
                    </ol>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="font-mono-meta mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-[#181615] px-5 py-3 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98]"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        LINK COPIED!
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        COPY &amp; SEND LINK
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="font-mono-meta mt-2.5 flex w-full items-center justify-between gap-2 rounded border border-[#181615]/15 bg-white px-3 py-1.5 text-[9px] text-[#5c5651] hover:border-[#181615]"
                  >
                    <span className="truncate">{shareUrl}</span>
                    <Copy className="h-3 w-3 shrink-0" />
                  </button>

                  <p className="font-mono-meta mt-2.5 inline-flex items-center gap-1.5 text-[9px] text-[#7c756f]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                    waiting for them to open the link...
                  </p>

                  <div className="mt-3 border-t border-[#181615]/10 pt-2.5">
                    <button
                      type="button"
                      onClick={handleOpenSoloBooth}
                      className="font-mono-meta text-[9px] tracking-[0.1em] text-[#5c5651] uppercase underline-offset-4 hover:text-[#181615] hover:underline"
                    >
                      Wait nahi karna? Snap My Half First →
                    </button>
                  </div>
                </div>
              )}

              {boothStage === 'halfReady' && (
                <div key="stage-half-ready" className="animate-stage-in">
                  <span className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-emerald-700/20 bg-emerald-50 px-3 py-1 text-[8px] tracking-[0.16em] text-emerald-800 uppercase">
                    Your Half Saved ✓
                  </span>
                  <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase">
                    NOW SEND
                    <br />
                    THE LINK
                  </h1>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5c5651]">
                    Tumhari photos save ho gayi hain! Ab ye link bhejo — jaise hi wo apni photos
                    lenge, full strip automatically print ho jayegi.
                  </p>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="font-mono-meta mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-[#181615] px-5 py-3 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98]"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        LINK COPIED!
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        COPY &amp; SEND LINK
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="font-mono-meta mt-2.5 flex w-full items-center justify-between gap-2 rounded border border-[#181615]/15 bg-white px-3 py-1.5 text-[9px] text-[#5c5651] hover:border-[#181615]"
                  >
                    <span className="truncate">{shareUrl}</span>
                    <Copy className="h-3 w-3 shrink-0" />
                  </button>

                  <div className="mt-3 border-t border-[#181615]/10 pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (soundEnabled) playPrinterSound();
                        setBoothStage('dispensing');
                      }}
                      className="font-mono-meta text-[9px] tracking-[0.1em] text-[#5c5651] uppercase underline-offset-4 hover:text-[#181615] hover:underline"
                    >
                      Preview / Download Strip Now →
                    </button>
                  </div>
                </div>
              )}

              {boothStage === 'ready' && (
                <div key="stage-ready" className="animate-stage-in">
                  <span className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-emerald-700/20 bg-emerald-50 px-3 py-1 text-[8px] tracking-[0.16em] text-emerald-800 uppercase">
                    Step 2 of 3 · Ready To Pose
                  </span>
                  <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase">
                    {partnerAlreadyDone ? (
                      <>
                        MATCH THEIR
                        <br />
                        POSES
                      </>
                    ) : (
                      <>
                        YOU&apos;RE
                        <br />
                        BOTH HERE
                      </>
                    )}
                  </h1>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5c5651]">
                    {partnerAlreadyDone
                      ? 'Unki photos strip mein aa chuki hain! Apna pose match karo aur START dabao.'
                      : 'Dono camera mein ready ho jao. Koi bhi ek START dabaye toh saath mein countdown chalega.'}
                  </p>

                  <button
                    type="button"
                    disabled={cameraStatus !== 'ready'}
                    onClick={handleStartTogetherSession}
                    className="font-mono-meta mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-[#181615] px-5 py-3.5 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98] disabled:opacity-40"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    START! ({poseCount} POSES)
                  </button>

                  <p className="font-mono-meta mt-2.5 inline-flex items-center gap-1.5 text-[9px] text-[#5c5651]">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {partnerAlreadyDone
                      ? 'their half is ready'
                      : rtcStatus === 'connected'
                        ? 'live video connected'
                        : 'both connected'}
                  </p>
                </div>
              )}

              {boothStage === 'capturing' && (
                <div key="stage-capturing" className="animate-stage-in">
                  <Music className="h-5 w-5 text-[#181615]" />
                  <p className="font-mono-meta mt-3 text-[10px] tracking-[0.2em] text-[#7c756f] uppercase">
                    POSE 0{activeSlot + 1} OF 0{poseCount}
                  </p>

                  <div className="mt-2 flex min-h-[4.5rem] items-center">
                    <h2
                      key={activeLyricCue}
                      className="animate-lyric-in text-2xl leading-[1.06] font-black tracking-tight text-[#181615] uppercase sm:text-3xl"
                    >
                      {activeLyricCue}
                    </h2>
                  </div>

                  <p className="font-mono-meta mt-2 text-[9px] tracking-[0.14em] text-[#7c756f] uppercase">
                    ♪ {songTitle}
                  </p>

                  <button
                    type="button"
                    onClick={handleCancelCapture}
                    className="font-mono-meta mt-5 inline-flex items-center gap-1.5 rounded border border-[#181615]/20 bg-white px-4 py-2 text-[9px] tracking-[0.14em] text-[#3c3734] uppercase hover:border-[#181615]"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" />
                    STOP
                  </button>
                </div>
              )}

              {/* Optional Collapsible Quick Setup (Pose Count & Labels Only) */}
              {!isAutoRunning && (
                <div className="mt-5 border-t border-[#181615]/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowQuickSetup((v) => !v)}
                    className="font-mono-meta inline-flex items-center gap-1.5 text-[9px] tracking-[0.12em] text-[#5c5651] uppercase hover:text-[#181615]"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    {showQuickSetup ? 'Hide Pose Count & Names' : 'Change Pose Count or Names'}
                  </button>

                  {showQuickSetup && (
                    <div className="animate-stage-in mt-3 space-y-3 rounded-xl border border-[#181615]/10 bg-white p-3.5">
                      <div>
                        <p className="font-mono-meta text-[8px] tracking-[0.16em] text-[#7c756f] uppercase">
                          Kitni Photos Leni Hain (1–4)
                        </p>
                        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => handleChangePoseCount(num)}
                              className={`font-mono-meta rounded py-1.5 text-[10px] font-medium transition ${
                                poseCount === num
                                  ? 'bg-[#181615] text-white'
                                  : 'bg-[#f6f2ed] text-[#3c3734] hover:bg-[#eae4dd]'
                              }`}
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="font-mono-meta text-[8px] tracking-[0.14em] text-[#7c756f] uppercase">
                            Left Label
                          </label>
                          <input
                            type="text"
                            value={city1}
                            maxLength={14}
                            onChange={(e) => {
                              markDirty();
                              setCity1(e.target.value);
                            }}
                            className="mt-1 w-full rounded border border-[#181615]/15 bg-[#f6f2ed] px-2.5 py-1 text-xs text-[#181615] focus:border-[#181615] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="font-mono-meta text-[8px] tracking-[0.14em] text-[#7c756f] uppercase">
                            Right Label
                          </label>
                          <input
                            type="text"
                            value={city2}
                            maxLength={14}
                            onChange={(e) => {
                              markDirty();
                              setCity2(e.target.value);
                            }}
                            className="mt-1 w-full rounded border border-[#181615]/15 bg-[#f6f2ed] px-2.5 py-1 text-xs text-[#181615] focus:border-[#181615] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* CENTER LIVE STRIP */}
            <div className="order-2">
              <PhotoStrip
                leftPhotos={leftPhotos}
                rightPhotos={rightPhotos}
                leftFilters={leftFilters}
                rightFilters={rightFilters}
                globalFilter={globalFilter}
                onChangeSlotFilter={handleChangeSlotFilter}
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
                videoRef={videoRef}
                streamRef={streamRef}
                remoteStream={remoteStream}
                cameraStatus={cameraStatus}
                cameraError={cameraError}
                mirrorCamera={mirrorCamera}
                onToggleMirror={() => setMirrorCamera((v) => !v)}
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled((v) => !v)}
                countdown={countdown}
                isAutoRunning={isAutoRunning}
                onToggleCamera={toggleCamera}
                onStartCamera={startCamera}
                onSingleShot={handleSingleShot}
                onCancelCapture={handleCancelCapture}
                city1={city1}
                city2={city2}
                songTitle={songTitle}
                songLyric={songLyric}
                dateLabel={dateLabel}
              />
            </div>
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
