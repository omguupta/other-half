import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, RotateCcw } from 'lucide-react';
import { PhotoStrip } from './components/PhotoStrip';
import { EditorialDetails } from './components/EditorialDetails';
import { CaptureBooth } from './components/CaptureBooth';
import { PartnerSyncPanel } from './components/PartnerSyncPanel';
import { JoinCodeModal } from './components/JoinCodeModal';
import {
  exportStripPng,
  getDefaultLayoutForCount,
  processUploadedImage,
} from './utils/imageProcessing';
import {
  buildShareableUrl,
  generateSessionCode,
  getIncomingSessionCode,
  loadSessionFromSupabase,
  normalizeCode,
  saveSessionToSupabase,
  subscribeToSession,
} from './utils/sync';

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
  const [showTitle, setShowTitle] = useState(true);
  const [stripTitle, setStripTitle] = useState('OTHER HALF');
  const [captionMode, setCaptionMode] = useState('single');
  const [leftNote, setLeftNote] = useState('Thinking of you from miles away');
  const [rightNote, setRightNote] = useState('Counting days until we meet');

  const [activeRole, setActiveRole] = useState('left');
  const [activeSlot, setActiveSlot] = useState(0);

  const [city1, setCity1] = useState('NEW YORK');
  const [city2, setCity2] = useState('SEOUL');
  const [songTitle, setSongTitle] = useState('Mitski — My Love Mine All Mine');
  const [songLyric, setSongLyric] = useState(
    'Nothing in the world belongs to me, but my love mine, all mine'
  );
  const [dateLabel, setDateLabel] = useState(() => getTodayLabel());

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

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3600);
  }, []);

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

  useEffect(() => {
    if (!hydrated || !sessionCode) return;

    const unsubscribe = subscribeToSession(sessionCode, (remote) => {
      if (!remote) return;
      if (activeRoleRef.current === 'left') {
        setRightPhotos(remote.rightPhotos);
        if (remote.rightFilters) setRightFilters(remote.rightFilters);
        if (remote.rightNote !== undefined) setRightNote(remote.rightNote);
      } else {
        setLeftPhotos(remote.leftPhotos);
        if (remote.leftFilters) setLeftFilters(remote.leftFilters);
        if (remote.leftNote !== undefined) setLeftNote(remote.leftNote);
        if (remote.poseCount) {
          setPoseCount(remote.poseCount);
          setActiveSlot((prev) => (prev >= remote.poseCount ? 0 : prev));
        }
        if (remote.layoutId) setLayoutId(remote.layoutId);
        if (remote.frameRatio) setFrameRatio(remote.frameRatio);
        if (remote.collageRatio) setCollageRatio(remote.collageRatio);
        if (remote.showTitle !== undefined) setShowTitle(remote.showTitle);
        if (remote.stripTitle !== undefined) setStripTitle(remote.stripTitle);
        if (remote.captionMode) setCaptionMode(remote.captionMode);
      }
    });

    return unsubscribe;
  }, [hydrated, sessionCode]);

  const persistSessionNow = useCallback(
    async (overrides = {}) => {
      setSyncStatus('saving');
      setSyncError('');
      const { error } = await saveSessionToSupabase(sessionCode, {
        leftPhotos,
        rightPhotos,
        leftFilters,
        rightFilters,
        globalFilter,
        poseCount,
        layoutId,
        frameRatio,
        collageRatio,
        showTitle,
        stripTitle,
        captionMode,
        leftNote,
        rightNote,
        city1,
        city2,
        songTitle,
        songLyric,
        dateLabel,
        ...overrides,
      });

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
      leftPhotos,
      rightPhotos,
      leftFilters,
      rightFilters,
      globalFilter,
      poseCount,
      layoutId,
      frameRatio,
      collageRatio,
      showTitle,
      stripTitle,
      captionMode,
      leftNote,
      rightNote,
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
    }, 650);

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

  const markDirty = () => setHasUnsavedActivity(true);

  const myPhotos = activeRole === 'left' ? leftPhotos : rightPhotos;
  const partnerPhotos = activeRole === 'left' ? rightPhotos : leftPhotos;
  const myFilters = activeRole === 'left' ? leftFilters : rightFilters;

  const setPhotoAtSlot = (role, index, dataUrl) => {
    markDirty();
    const updater = (prev) => {
      const next = [...prev];
      next[index] = dataUrl;
      return next;
    };
    if (role === 'left') {
      setLeftPhotos(updater);
    } else {
      setRightPhotos(updater);
    }
  };

  const handleCaptureFrame = (slotIndex, dataUrl) => {
    setPhotoAtSlot(activeRole, slotIndex, dataUrl);
    const current = (activeRole === 'left' ? [...leftPhotos] : [...rightPhotos]).slice(
      0,
      poseCount
    );
    current[slotIndex] = dataUrl;
    const nextEmpty = current.findIndex((p) => !p);
    if (nextEmpty !== -1) {
      setActiveSlot(nextEmpty);
    }
  };

  const handleUploadSingleSlot = async (role, index, file) => {
    try {
      const normalized = await processUploadedImage(file);
      setPhotoAtSlot(role, index, normalized);
      setActiveRole(role);
      setActiveSlot(index);
    } catch {
      showToast('Could not load that image file.');
    }
  };

  const handleUploadMultiple = async (files) => {
    try {
      const processed = await Promise.all(files.map((f) => processUploadedImage(f)));
      markDirty();
      const setter = activeRole === 'left' ? setLeftPhotos : setRightPhotos;

      setter((prev) => {
        const next = [...prev];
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
        return next;
      });
      showToast(`Added ${processed.length} photo${processed.length > 1 ? 's' : ''} to strip.`);
    } catch {
      showToast('One or more uploaded images could not be read.');
    }
  };

  const handleRetakeSlot = (index) => {
    setActiveSlot(index);
    setPhotoAtSlot(activeRole, index, null);
  };

  const handleSwitchRole = (nextRole) => {
    setActiveRole(nextRole);
    const col = (nextRole === 'left' ? leftPhotos : rightPhotos).slice(0, poseCount);
    const firstEmpty = col.findIndex((p) => !p);
    setActiveSlot(firstEmpty >= 0 ? firstEmpty : 0);
  };

  const handleChangePoseCount = (nextCount) => {
    markDirty();
    setPoseCount(nextCount);
    setLayoutId(getDefaultLayoutForCount(nextCount));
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
    setGlobalFilter(nextFilter);
    setLeftFilters([nextFilter, nextFilter, nextFilter, nextFilter]);
    setRightFilters([nextFilter, nextFilter, nextFilter, nextFilter]);
  };

  const handleChangeSlotFilter = (role, index, nextFilter) => {
    markDirty();
    const updater = (prev) => {
      const next = [...prev];
      next[index] = nextFilter;
      return next;
    };
    if (role === 'left') {
      setLeftFilters(updater);
    } else {
      setRightFilters(updater);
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
    setSessionCode(freshCode);
    setLeftPhotos([null, null, null, null]);
    setRightPhotos([null, null, null, null]);
    setLeftFilters(['bw', 'bw', 'bw', 'bw']);
    setRightFilters(['bw', 'bw', 'bw', 'bw']);
    setGlobalFilter('bw');
    setPoseCount(4);
    setLayoutId('strip4x2');
    setFrameRatio('4:5');
    setCollageRatio('auto');
    setShowTitle(true);
    setStripTitle('OTHER HALF');
    setCaptionMode('single');
    setLeftNote('Thinking of you from miles away');
    setRightNote('Counting days until we meet');
    setActiveRole('left');
    setActiveSlot(0);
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
        leftPhotos,
        rightPhotos,
        leftFilters,
        rightFilters,
        globalFilter,
        poseCount,
        layoutId,
        frameRatio,
        collageRatio,
        showTitle,
        stripTitle,
        captionMode,
        leftNote,
        rightNote,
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

      {/* Minimal Editorial Header */}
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

      {/* Main Editorial Two-Column Studio */}
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[440px_1fr] lg:gap-12">
          {/* Left Column: Photobooth Strip + Per-Frame Filter Bar */}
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
              showTitle={showTitle}
              stripTitle={stripTitle}
              captionMode={captionMode}
              leftNote={leftNote}
              rightNote={rightNote}
              activeRole={activeRole}
              activeSlot={activeSlot}
              onSelectSlot={setActiveSlot}
              onUploadSingleSlot={handleUploadSingleSlot}
              onRetakeSlot={handleRetakeSlot}
              city1={city1}
              city2={city2}
              songTitle={songTitle}
              songLyric={songLyric}
              dateLabel={dateLabel}
            />
          </div>

          {/* Right Column: Layouts, Single & Collage Ratios, Title, Filters, Captions, Booth & Sync */}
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
                setLeftNote(val);
              }}
              onChangeRightNote={(val) => {
                markDirty();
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

            <CaptureBooth
              activeRole={activeRole}
              activeSlot={activeSlot}
              poseCount={poseCount}
              frameRatio={frameRatio}
              myPhotos={myPhotos}
              partnerPhotos={partnerPhotos}
              myFilters={myFilters}
              globalFilter={globalFilter}
              onSelectSlot={setActiveSlot}
              onCaptureFrame={handleCaptureFrame}
              onUploadMultiple={handleUploadMultiple}
              triggerFlash={() => setFlashId((n) => n + 1)}
            />

            <PartnerSyncPanel
              sessionCode={sessionCode}
              activeRole={activeRole}
              poseCount={poseCount}
              leftCount={leftCount}
              rightCount={rightCount}
              syncStatus={syncStatus}
              syncError={syncError}
              onCopyShareLink={handleCopyShareLink}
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
