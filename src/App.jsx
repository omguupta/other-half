import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, RotateCcw } from 'lucide-react';
import { PhotoStrip } from './components/PhotoStrip';
import { EditorialDetails } from './components/EditorialDetails';
import { PartnerSyncPanel } from './components/PartnerSyncPanel';
import { JoinCodeModal } from './components/JoinCodeModal';
import {
  captureVideoFrame,
  exportStripPng,
  getDefaultLayoutForCount,
  processUploadedImage,
} from './utils/imageProcessing';
import { playCountdownBeep, playShutterSound } from './utils/audio';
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
  const [leftNote, setLeftNote] = useState('Thinking of you from miles away');
  const [rightNote, setRightNote] = useState('Counting days until we meet');

  const [activeRole, setActiveRole] = useState('left');
  const [activeSlot, setActiveSlot] = useState(0);
  const [retakingSlot, setRetakingSlot] = useState(null);

  const [city1, setCity1] = useState('NEW YORK');
  const [city2, setCity2] = useState('SEOUL');
  const [songTitle, setSongTitle] = useState('Mitski — My Love Mine All Mine');
  const [songLyric, setSongLyric] = useState(
    'Nothing in the world belongs to me, but my love mine, all mine'
  );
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

  // Live WebRTC partner stream state
  const [remoteStream, setRemoteStream] = useState(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [rtcStatus, setRtcStatus] = useState('waiting');

  const [flashId, setFlashId] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [hasUnsavedActivity, setHasUnsavedActivity] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle');
  const [syncError, setSyncError] = useState('');

  const activeRoleRef = useRef(activeRole);
  activeRoleRef.current = activeRole;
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
  const lastLocalMutationAtRef = useRef(0);
  const saveSeqRef = useRef(0);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3600);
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
      setCameraError('Webcam not supported. Use Upload.');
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
      liveRoomRef.current?.notifyLocalStreamChanged();
    } catch (err) {
      setCameraStatus('error');
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera blocked. Allow access or Upload.'
          : 'No camera found. Use Upload.'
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
      if (leftFilled > 0 && rightFilled < nextCount) {
        setActiveRole('right');
        const firstEmptyRight = sliceRight.findIndex((p) => !p);
        setActiveSlot(firstEmptyRight >= 0 ? firstEmptyRight : 0);
      } else {
        setActiveRole('left');
        setActiveSlot(0);
      }

      setSyncStatus('saved');
      setSyncError('');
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

    loadSessionFromSupabase(incomingCode).then(({ session, error }) => {
      if (!active) return;
      if (error) {
        setSyncStatus('error');
        setSyncError(`Could not load session: ${error.message}`);
      } else if (session) {
        applyLoadedSession(
          session,
          `Partner session ${session.code} loaded — take your matching poses on the right.`
        );
      } else {
        showToast(`Session ${incomingCode} is empty or not created yet.`);
      }
      setHydrated(true);
    });

    return () => {
      active = false;
    };
  }, [applyLoadedSession, showToast]);

  const applyRemotePartnerUpdate = useCallback((remote) => {
    if (!remote) return;
    if (Date.now() - lastLocalMutationAtRef.current < 1400) return;

    if (activeRoleRef.current === 'left') {
      if (
        Array.isArray(remote.rightPhotos) &&
        JSON.stringify(remote.rightPhotos) !== JSON.stringify(rightPhotosRef.current)
      ) {
        setRightPhotos(remote.rightPhotos);
      }
      if (
        Array.isArray(remote.rightFilters) &&
        JSON.stringify(remote.rightFilters) !== JSON.stringify(rightFiltersRef.current)
      ) {
        setRightFilters(remote.rightFilters);
      }
      if (remote.rightNote !== undefined && remote.rightNote !== rightNoteRef.current) {
        setRightNote(remote.rightNote);
      }
    } else {
      if (
        Array.isArray(remote.leftPhotos) &&
        JSON.stringify(remote.leftPhotos) !== JSON.stringify(leftPhotosRef.current)
      ) {
        setLeftPhotos(remote.leftPhotos);
      }
      if (
        Array.isArray(remote.leftFilters) &&
        JSON.stringify(remote.leftFilters) !== JSON.stringify(leftFiltersRef.current)
      ) {
        setLeftFilters(remote.leftFilters);
      }
      if (remote.leftNote !== undefined && remote.leftNote !== leftNoteRef.current) {
        setLeftNote(remote.leftNote);
      }
      if (remote.poseCount) {
        setPoseCount(remote.poseCount);
        setActiveSlot((prev) => (prev >= remote.poseCount ? 0 : prev));
      }
      if (remote.layoutId) setLayoutId(remote.layoutId);
      if (remote.frameRatio) setFrameRatio(remote.frameRatio);
      if (remote.collageRatio) setCollageRatio(remote.collageRatio);
      if (remote.frameTheme) setFrameTheme(remote.frameTheme);
      if (remote.showTitle !== undefined) setShowTitle(remote.showTitle);
      if (remote.stripTitle !== undefined) setStripTitle(remote.stripTitle);
      if (remote.captionMode) setCaptionMode(remote.captionMode);
    }
  }, []);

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
    }, 3000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        pullLatestFromSupabase();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [hydrated, sessionCode, applyRemotePartnerUpdate, pullLatestFromSupabase]);

  const markDirty = () => {
    lastLocalMutationAtRef.current = Date.now();
    setHasUnsavedActivity(true);
  };

  const setPhotoAtSlot = useCallback((role, index, dataUrl) => {
    markDirty();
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
  }, []);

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

  const runSingleCountdownAndSnap = useCallback(
    async (slotIndex) => {
      setActiveSlot(slotIndex);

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

  // Executes synchronized co-capture when triggered by either partner
  const executeCoCaptureEvent = useCallback(
    async (payload) => {
      if (!payload?.eventId) return;
      if (handledCoCaptureIdsRef.current.has(payload.eventId)) return;
      handledCoCaptureIdsRef.current.add(payload.eventId);

      cancelAutoRef.current = false;
      setIsAutoRunning(true);
      const slot = Math.max(0, Math.min(poseCount - 1, Number(payload.slotIndex) || 0));
      setRetakingSlot(slot);
      await runSingleCountdownAndSnap(slot);
      setRetakingSlot(null);
      setIsAutoRunning(false);
    },
    [poseCount, runSingleCountdownAndSnap]
  );

  // Connect live WebRTC room for side-by-side live video & co-capture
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
          showToast('Partner joined live room — cameras connecting!');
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
  }, [hydrated, sessionCode, activeRole, executeCoCaptureEvent, showToast]);

  const handleCoCaptureSingle = async () => {
    if (cameraStatus !== 'ready' || countdown !== null || isAutoRunning) return;
    const payload = {
      eventId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      slotIndex: activeSlot,
      initiatedBy: activeRole,
    };
    await liveRoomRef.current?.sendCoCapture(payload);
    executeCoCaptureEvent(payload);
  };

  const persistSessionNow = useCallback(
    async (overrides = {}) => {
      const seq = ++saveSeqRef.current;
      setSyncStatus('saving');
      setSyncError('');

      const { error } = await saveSessionToSupabase(sessionCode, {
        leftPhotos: leftPhotosRef.current,
        rightPhotos: rightPhotosRef.current,
        leftFilters: leftFiltersRef.current,
        rightFilters: rightFiltersRef.current,
        globalFilter,
        poseCount,
        layoutId,
        frameRatio,
        collageRatio,
        frameTheme,
        showTitle,
        stripTitle,
        captionMode,
        leftNote: leftNoteRef.current,
        rightNote: rightNoteRef.current,
        city1,
        city2,
        songTitle,
        songLyric,
        dateLabel,
        ...overrides,
      });

      if (seq !== saveSeqRef.current) {
        return !error;
      }

      if (error) {
        setSyncStatus('error');
        setSyncError(`Sync failed: ${error.message}`);
        return false;
      }

      setSyncStatus('saved');
      setSyncError('');
      return true;
    },
    [
      sessionCode,
      globalFilter,
      poseCount,
      layoutId,
      frameRatio,
      collageRatio,
      frameTheme,
      showTitle,
      stripTitle,
      captionMode,
      city1,
      city2,
      songTitle,
      songLyric,
      dateLabel,
    ]
  );

  useEffect(() => {
    if (!hydrated || !hasUnsavedActivity) return;

    const timer = setTimeout(() => {
      persistSessionNow();
    }, 550);

    return () => clearTimeout(timer);
  }, [
    hydrated,
    hasUnsavedActivity,
    persistSessionNow,
    leftPhotos,
    rightPhotos,
    leftFilters,
    rightFilters,
    globalFilter,
    poseCount,
    layoutId,
    frameRatio,
    collageRatio,
    frameTheme,
    showTitle,
    stripTitle,
    captionMode,
    leftNote,
    rightNote,
    city1,
    city2,
    songTitle,
    songLyric,
  ]);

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

    const slotIndices = Array.from({ length: poseCount }, (_, i) => i);
    const currentCol = activeRole === 'left' ? leftPhotosRef.current : rightPhotosRef.current;
    const emptyIndices = slotIndices.filter((i) => !currentCol[i]);
    const queue = emptyIndices.length > 0 ? emptyIndices : slotIndices;

    if (emptyIndices.length === 0) {
      setRetakingSlot(queue[0]);
    }

    for (let i = 0; i < queue.length; i++) {
      if (cancelAutoRef.current) break;
      setRetakingSlot(queue[i]);
      const ok = await runSingleCountdownAndSnap(queue[i]);
      if (!ok || cancelAutoRef.current) break;
      if (i < queue.length - 1) {
        await sleep(750);
      }
    }

    setCountdown(null);
    setRetakingSlot(null);
    setIsAutoRunning(false);
  };

  const handleCancelCapture = () => {
    cancelAutoRef.current = true;
    setCountdown(null);
    setRetakingSlot(null);
    setIsAutoRunning(false);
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
    } catch {
      showToast('Could not load that image file.');
    }
  };

  const handleUploadMultiple = async (files) => {
    try {
      const processed = await Promise.all(files.map((f) => processUploadedImage(f)));
      markDirty();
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
      showToast(`Added ${processed.length} photo${processed.length > 1 ? 's' : ''} to strip.`);
    } catch {
      showToast('One or more uploaded images could not be read.');
    }
  };

  const handleSelectSlot = (index) => {
    setActiveSlot(index);
    if (retakingSlot !== null && retakingSlot !== index) {
      setRetakingSlot(null);
    }
  };

  const handleStartRetake = (index) => {
    setActiveSlot(index);
    setRetakingSlot(index);
  };

  const handleCancelRetake = () => {
    setRetakingSlot(null);
  };

  const handleSwitchRole = (nextRole) => {
    setActiveRole(nextRole);
    setRetakingSlot(null);
    const col = (nextRole === 'left' ? leftPhotosRef.current : rightPhotosRef.current).slice(
      0,
      poseCount
    );
    const firstEmpty = col.findIndex((p) => !p);
    setActiveSlot(firstEmpty >= 0 ? firstEmpty : 0);
  };

  const handleChangePoseCount = (nextCount) => {
    markDirty();
    setPoseCount(nextCount);
    setLayoutId(getDefaultLayoutForCount(nextCount));
    setRetakingSlot(null);
    setActiveSlot((prev) => (prev >= nextCount ? 0 : prev));
  };

  const handleChangeLayoutId = (nextLayout) => {
    markDirty();
    setLayoutId(nextLayout);
  };

  const handleChangeFrameRatio = (nextFrameRatio) => {
    markDirty();
    setFrameRatio(nextFrameRatio);
  };

  const handleChangeCollageRatio = (nextCollageRatio) => {
    markDirty();
    setCollageRatio(nextCollageRatio);
  };

  const handleChangeFrameTheme = (nextTheme) => {
    markDirty();
    setFrameTheme(nextTheme);
  };

  const handleChangeShowTitle = (nextShow) => {
    markDirty();
    setShowTitle(nextShow);
  };

  const handleChangeStripTitle = (nextTitle) => {
    markDirty();
    setStripTitle(nextTitle);
  };

  const handleChangeCaptionMode = (nextMode) => {
    markDirty();
    setCaptionMode(nextMode);
  };

  const handleApplyGlobalFilter = (nextFilter) => {
    markDirty();
    const all = [nextFilter, nextFilter, nextFilter, nextFilter];
    setGlobalFilter(nextFilter);
    leftFiltersRef.current = all;
    rightFiltersRef.current = all;
    setLeftFilters(all);
    setRightFilters(all);
  };

  const handleChangeSlotFilter = (role, index, nextFilter) => {
    markDirty();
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

  const handleCopyShareLink = async () => {
    const saved = await persistSessionNow();
    if (!saved) {
      showToast('Could not sync to Supabase — check your sessions table.');
      return false;
    }

    const shareUrl = buildShareableUrl(sessionCode);
    window.history.replaceState(null, '', shareUrl);

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(`Invite link copied (?session=${sessionCode}).`);
    } catch {
      showToast(`Share URL ready in address bar (?session=${sessionCode}).`);
    }
    return true;
  };

  const handleJoinCode = async (rawCode) => {
    const clean = normalizeCode(rawCode);
    const { session, error } = await loadSessionFromSupabase(clean);

    if (error) {
      return {
        ok: false,
        message: `Supabase error: ${error.message}`,
      };
    }

    if (!session) {
      return {
        ok: false,
        message: `No session found for code "${clean}". Make sure your partner clicked Copy Partner Invite Link first.`,
      };
    }

    const shareUrl = buildShareableUrl(session.code);
    window.history.replaceState(null, '', shareUrl);
    applyLoadedSession(session, `Joined session ${clean} — your partner’s poses are on the left.`);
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
    setLeftNote('Thinking of you from miles away');
    setRightNote('Counting days until we meet');
    setActiveRole('left');
    setActiveSlot(0);
    setRetakingSlot(null);
    setDateLabel(getTodayLabel());
    setHasUnsavedActivity(false);
    setSyncStatus('idle');
    setSyncError('');
    window.history.replaceState(null, '', import.meta.env.BASE_URL || '/');
    showToast(`Started fresh session ${freshCode}`);
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      const pngUrl = await exportStripPng({
        leftPhotos: leftPhotosRef.current,
        rightPhotos: rightPhotosRef.current,
        leftFilters: leftFiltersRef.current,
        rightFilters: rightFiltersRef.current,
        globalFilter,
        poseCount,
        layoutId,
        frameRatio,
        collageRatio,
        frameTheme,
        showTitle,
        stripTitle,
        captionMode,
        leftNote: leftNoteRef.current,
        rightNote: rightNoteRef.current,
        city1,
        city2,
        songTitle,
        songLyric,
        dateLabel,
      });
      const link = document.createElement('a');
      const slug1 = (city1 || 'city1').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const slug2 = (city2 || 'city2').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const ratioTag =
        collageRatio && collageRatio !== 'auto' ? `-${collageRatio.replace(':', 'x')}` : '';
      link.download = `photobooth-${slug1}-${slug2}${ratioTag}.png`;
      link.href = pngUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(
        `High-resolution ${collageRatio === 'auto' ? `${poseCount}×2` : collageRatio} PNG downloaded.`
      );
    } catch {
      showToast('Could not export PNG. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const leftCount = leftPhotos.slice(0, poseCount).filter(Boolean).length;
  const rightCount = rightPhotos.slice(0, poseCount).filter(Boolean).length;

  return (
    <div className="relative min-h-screen bg-[#f5f2f0] text-[#171514]">
      <div className="film-grain-overlay" aria-hidden="true" />

      {flashId > 0 && (
        <div
          key={flashId}
          className="animate-shutter-flash pointer-events-none fixed inset-0 z-50 bg-white"
        />
      )}

      <header className="relative z-10 border-b border-[#171514]/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-2xl font-medium tracking-[0.12em] text-[#171514]">
              OTHER HALF
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#171514]/15 bg-white/70 p-0.5">
              <button
                type="button"
                onClick={() => handleSwitchRole('left')}
                className={`font-mono-meta rounded-full px-3 py-1 text-[10px] tracking-[0.12em] uppercase transition ${
                  activeRole === 'left'
                    ? 'bg-[#171514] text-[#f5f2f0]'
                    : 'text-[#6c6560] hover:text-[#171514]'
                }`}
              >
                P1 · Left
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole('right')}
                className={`font-mono-meta rounded-full px-3 py-1 text-[10px] tracking-[0.12em] uppercase transition ${
                  activeRole === 'right'
                    ? 'bg-[#171514] text-[#f5f2f0]'
                    : 'text-[#6c6560] hover:text-[#171514]'
                }`}
              >
                P2 · Right
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsJoinOpen(true)}
              className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#171514]/15 bg-white/70 px-3.5 py-1.5 text-[10px] tracking-[0.14em] text-[#3f3a36] uppercase transition hover:border-[#171514]/45 hover:bg-white"
            >
              <KeyRound className="h-3 w-3" />
              Join Code
            </button>

            <button
              type="button"
              onClick={handleResetSession}
              className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#171514]/15 px-3 py-1.5 text-[10px] tracking-[0.14em] text-[#6d6660] uppercase transition hover:border-[#171514]/45 hover:text-[#171514]"
              title="Start a brand new strip"
            >
              <RotateCcw className="h-3 w-3" />
              New
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="pointer-events-none fixed top-20 right-6 z-50 rounded-full bg-[#171514] px-5 py-2.5 text-xs tracking-wide text-[#f5f2f0] shadow-lg">
          {toast}
        </div>
      )}

      <main className="relative z-10 mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[440px_1fr] lg:gap-12">
          <div className="lg:sticky lg:top-8">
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
              onSelectSlot={handleSelectSlot}
              onStartRetake={handleStartRetake}
              onCancelRetake={handleCancelRetake}
              onUploadSingleSlot={handleUploadSingleSlot}
              onUploadMultiple={handleUploadMultiple}
              videoRef={videoRef}
              streamRef={streamRef}
              remoteStream={remoteStream}
              partnerOnline={partnerOnline}
              rtcStatus={rtcStatus}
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
              onAutoSession={handleAutoSession}
              onSingleShot={handleSingleShot}
              onCoCaptureSingle={handleCoCaptureSingle}
              onCancelCapture={handleCancelCapture}
              city1={city1}
              city2={city2}
              songTitle={songTitle}
              songLyric={songLyric}
              dateLabel={dateLabel}
            />
          </div>

          <div className="min-w-0">
            <EditorialDetails
              activeRole={activeRole}
              poseCount={poseCount}
              onChangePoseCount={handleChangePoseCount}
              layoutId={layoutId}
              onChangeLayoutId={handleChangeLayoutId}
              frameRatio={frameRatio}
              onChangeFrameRatio={handleChangeFrameRatio}
              collageRatio={collageRatio}
              onChangeCollageRatio={handleChangeCollageRatio}
              frameTheme={frameTheme}
              onChangeFrameTheme={handleChangeFrameTheme}
              showTitle={showTitle}
              onChangeShowTitle={handleChangeShowTitle}
              stripTitle={stripTitle}
              onChangeStripTitle={handleChangeStripTitle}
              captionMode={captionMode}
              onChangeCaptionMode={handleChangeCaptionMode}
              leftNote={leftNote}
              rightNote={rightNote}
              onChangeLeftNote={(val) => {
                markDirty();
                leftNoteRef.current = val;
                setLeftNote(val);
              }}
              onChangeRightNote={(val) => {
                markDirty();
                rightNoteRef.current = val;
                setRightNote(val);
              }}
              city1={city1}
              city2={city2}
              onChangeCity1={(val) => {
                markDirty();
                setCity1(val);
              }}
              onChangeCity2={(val) => {
                markDirty();
                setCity2(val);
              }}
              songTitle={songTitle}
              songLyric={songLyric}
              onChangeSongTitle={(val) => {
                markDirty();
                setSongTitle(val);
              }}
              onChangeSongLyric={(val) => {
                markDirty();
                setSongLyric(val);
              }}
              globalFilter={globalFilter}
              onApplyGlobalFilter={handleApplyGlobalFilter}
            />

            <PartnerSyncPanel
              sessionCode={sessionCode}
              activeRole={activeRole}
              poseCount={poseCount}
              leftCount={leftCount}
              rightCount={rightCount}
              partnerOnline={partnerOnline}
              rtcStatus={rtcStatus}
              onReconnectLive={() => liveRoomRef.current?.reconnect()}
              syncStatus={syncStatus}
              syncError={syncError}
              onCopyShareLink={handleCopyShareLink}
              onManualSync={pullLatestFromSupabase}
              onSwitchRole={handleSwitchRole}
              onDownloadPng={handleDownloadPng}
              isExporting={isExporting}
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
