import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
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

  // Strictly merge only the partner's column — never overwrite local user's column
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

  // Auto-transition to dispenser once both halves are filled while waiting on halfReady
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
        setBoothStage(partnerOnline ? 'ready' : 'intro');
      }
    },
    [getCuesForCurrentSong, poseCount, runSingleCountdownAndSnap, handleMyHalfCompleted, partnerOnline]
  );

  const executeCoCaptureEvent = useCallback(
    async (payload) => {
      if (!payload?.eventId) return;
      if (handledCoCaptureIdsRef.current.has(payload.eventId)) return;
      handledCoCaptureIdsRef.current.add(payload.eventId);

      // Never interrupt if user is already capturing or already finished their half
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
          setBoothStage((prev) => (prev === 'intro' || prev === 'waiting' ? 'ready' : prev));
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

  // Mode 1: Share link first and pose live together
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
        // Clipboard optional
      }
    }
  };

  // Mode 2: Snap your own half first, then copy & send link
  const handleSnapMyHalfFirst = () => {
    if (cameraStatus !== 'ready') {
      showToast('Turn camera on or upload your photos in the strip.');
      return;
    }
    runFullBoothSequence(true);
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
    setBoothStage(partnerOnline ? 'ready' : 'intro');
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
  const totalPosesLabel = `${poseCount * 2} POSES`;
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

            <button
              type="button"
              onClick={handleResetSession}
              className="font-mono-meta inline-flex items-center gap-1 rounded-full border border-[#181615]/15 bg-white px-3 py-1 text-[9px] tracking-[0.14em] text-[#5c5651] uppercase transition hover:border-[#181615] hover:text-[#181615]"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              New
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="pointer-events-none fixed top-16 right-6 z-50 rounded-full bg-[#181615] px-4 py-2 text-[11px] tracking-wide text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Responsive Booth Stage */}
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-4 sm:px-8 sm:py-6">
        <div className="grid w-full grid-cols-1 items-start gap-8 sm:grid-cols-[260px_1fr] lg:grid-cols-[270px_1fr_290px] lg:gap-8">
          {/* LEFT EDITORIAL PROMPT */}
          <div className="order-1 sm:col-start-2 lg:col-start-1 lg:sticky lg:top-6">
            {boothStage === 'intro' && (
              <div key="stage-intro" className="animate-stage-in">
                <Sparkles className="h-6 w-6 fill-[#181615] text-[#181615]" />
                <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase sm:text-4xl lg:text-[42px]">
                  {totalPosesLabel}
                  <br />
                  1 SONG
                  <br />
                  TOGETHER
                </h1>
                <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-[#5c5651]">
                  Take {poseCount} photos together from anywhere — with your partner, sibling,
                  best friend, or family. Pose live together or snap your half first and send the
                  link.
                </p>

                <div className="mt-5 flex w-full max-w-[260px] flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleStartLiveTogether}
                    className="font-mono-meta inline-flex w-full items-center justify-between rounded bg-[#181615] px-4 py-3 text-[10px] font-medium tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Users className="h-3.5 w-3.5" />
                      POSE LIVE TOGETHER
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSnapMyHalfFirst}
                    className="font-mono-meta inline-flex w-full items-center justify-between rounded border border-[#181615]/25 bg-white px-4 py-2.5 text-[10px] font-medium tracking-[0.12em] text-[#181615] uppercase transition hover:border-[#181615] active:scale-[0.98]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Camera className="h-3.5 w-3.5" />
                      SNAP MY HALF &amp; SEND LINK
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="font-mono-meta mt-2.5 text-[9px] leading-relaxed text-[#7c756f]">
                  or tap any frame on the strip to snap/upload one by one
                </p>
              </div>
            )}

            {boothStage === 'waiting' && (
              <div key="stage-waiting" className="animate-stage-in">
                <Sparkles className="h-6 w-6 fill-[#181615] text-[#181615]" />
                <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase sm:text-4xl lg:text-[42px]">
                  WAITING
                  <br />
                  FOR THEM
                </h1>
                <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-[#5c5651]">
                  Send this link to your other half. Keep this page open — as soon as they open
                  it, their camera appears right next to yours.
                </p>

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="font-mono-meta mt-5 inline-flex items-center gap-2 rounded bg-[#181615] px-5 py-3 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98]"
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
                  className="font-mono-meta mt-3 flex w-full max-w-[260px] items-center justify-between gap-2 rounded border border-[#181615]/15 bg-white px-3 py-1.5 text-[9px] text-[#5c5651] hover:border-[#181615]"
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
                    onClick={handleSnapMyHalfFirst}
                    className="font-mono-meta text-[9px] tracking-[0.1em] text-[#5c5651] uppercase underline-offset-4 hover:text-[#181615] hover:underline"
                  >
                    Snap My Half First Instead →
                  </button>
                </div>
              </div>
            )}

            {boothStage === 'halfReady' && (
              <div key="stage-half-ready" className="animate-stage-in">
                <Sparkles className="h-6 w-6 fill-[#181615] text-[#181615]" />
                <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase sm:text-4xl lg:text-[42px]">
                  YOUR HALF
                  <br />
                  IS READY
                </h1>
                <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-[#5c5651]">
                  Your poses are saved! Send this link to your other half — when they open it,
                  they&apos;ll see your photos and snap theirs right next to yours.
                </p>

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="font-mono-meta mt-5 inline-flex items-center gap-2 rounded bg-[#181615] px-5 py-3 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98]"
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
                  className="font-mono-meta mt-3 flex w-full max-w-[260px] items-center justify-between gap-2 rounded border border-[#181615]/15 bg-white px-3 py-1.5 text-[9px] text-[#5c5651] hover:border-[#181615]"
                >
                  <span className="truncate">{shareUrl}</span>
                  <Copy className="h-3 w-3 shrink-0" />
                </button>

                <p className="font-mono-meta mt-2.5 inline-flex items-center gap-1.5 text-[9px] text-[#7c756f]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  strip will print automatically once they finish
                </p>

                <div className="mt-3 border-t border-[#181615]/10 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (soundEnabled) playPrinterSound();
                      setBoothStage('dispensing');
                    }}
                    className="font-mono-meta text-[9px] tracking-[0.1em] text-[#5c5651] uppercase underline-offset-4 hover:text-[#181615] hover:underline"
                  >
                    Preview / Print Strip As-Is →
                  </button>
                </div>
              </div>
            )}

            {boothStage === 'ready' && (
              <div key="stage-ready" className="animate-stage-in">
                <Sparkles className="h-6 w-6 fill-[#181615] text-[#181615]" />
                <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase sm:text-4xl lg:text-[42px]">
                  {partnerAlreadyDone ? (
                    <>
                      THEIR HALF
                      <br />
                      IS IN
                    </>
                  ) : (
                    <>
                      YOU&apos;RE
                      <br />
                      BOTH HERE
                    </>
                  )}
                </h1>
                <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-[#5c5651]">
                  {partnerAlreadyDone
                    ? 'Your other half already snapped their poses. Line up yours next to theirs and press start to complete the strip.'
                    : "Line up your poses side-by-side. When you're ready, either of you can press start to snap together."}
                </p>

                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={cameraStatus !== 'ready'}
                    onClick={handleStartTogetherSession}
                    className="font-mono-meta inline-flex items-center gap-2 rounded bg-[#181615] px-5 py-3 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98] disabled:opacity-40"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    START!
                  </button>

                  <span className="font-mono-meta inline-flex items-center gap-1.5 text-[9px] text-[#5c5651]">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {partnerAlreadyDone
                      ? 'ready to match'
                      : rtcStatus === 'connected'
                        ? 'live video'
                        : 'both online'}
                  </span>
                </div>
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
                  CANCEL
                </button>
              </div>
            )}

            {boothStage === 'dispensing' && (
              <div key="stage-dispensing" className="animate-stage-in">
                <Sparkles className="h-6 w-6 fill-[#181615] text-[#181615]" />
                <h1 className="mt-3 text-3xl leading-[0.98] font-black tracking-tight text-[#181615] uppercase sm:text-4xl lg:text-[42px]">
                  UR
                  <br />
                  STRIP
                </h1>
                <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-[#5c5651]">
                  Fresh out of the booth. Download your high-res photo strip or tweak the film,
                  frame, and notes on the right.
                </p>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleDownloadPng}
                  className="font-mono-meta mt-5 inline-flex items-center gap-2 rounded bg-[#181615] px-5 py-3 text-[10px] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:bg-[#312d2b] active:scale-[0.98] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {isExporting ? 'EXPORTING...' : 'DOWNLOAD PNG'}
                </button>

                <div className="mt-3">
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="font-mono-meta inline-flex items-center gap-1.5 text-[9px] tracking-[0.12em] text-[#5c5651] uppercase hover:text-[#181615]"
                  >
                    <Link2 className="h-3 w-3" />
                    {copiedLink ? 'LINK COPIED!' : 'SHARE LINK TO JOIN'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CENTER LIVE STRIP / DISPENSER */}
          <div className="order-2 sm:col-start-1 sm:row-span-2 lg:col-start-2 lg:row-span-1">
            {boothStage === 'dispensing' ? (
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
                    partnerAlreadyDone ? 'ready' : partnerOnline ? 'ready' : 'halfReady'
                  )
                }
              />
            ) : (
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
            )}
          </div>

          {/* RIGHT CUSTOMIZATION PANEL */}
          <div className="order-3 sm:col-start-2 lg:col-start-3">
            <EditorialDetails
              activeRole={activeRole}
              onSwitchRole={(nextRole) => {
                setActiveRole(nextRole);
                setActiveSlot(0);
              }}
              poseCount={poseCount}
              onChangePoseCount={handleChangePoseCount}
              layoutId={layoutId}
              onChangeLayoutId={(val) => {
                setLayoutId(val);
              }}
              frameRatio={frameRatio}
              onChangeFrameRatio={(val) => {
                setFrameRatio(val);
              }}
              collageRatio={collageRatio}
              onChangeCollageRatio={(val) => {
                setCollageRatio(val);
              }}
              frameThemeValue={frameTheme}
              onChangeFrameTheme={(val) => {
                setFrameTheme(val);
              }}
              showTitle={showTitle}
              onChangeShowTitle={(val) => {
                setShowTitle(val);
              }}
              stripTitle={stripTitle}
              onChangeStripTitle={(val) => {
                setStripTitle(val);
              }}
              captionMode={captionMode}
              onChangeCaptionMode={(val) => {
                setCaptionMode(val);
              }}
              leftNote={leftNote}
              onChangeLeftNote={(val) => {
                setLeftNote(val);
              }}
              rightNote={rightNote}
              onChangeRightNote={(val) => {
                setRightNote(val);
              }}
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

      <JoinCodeModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        onJoinCode={handleJoinCode}
      />
    </div>
  );
}
