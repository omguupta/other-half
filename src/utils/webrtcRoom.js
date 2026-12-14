import { supabase } from '../lib/supabase';
import { normalizeCode } from './sync';

const RTC_CONFIG = {
  iceCandidatePoolSize: 4,
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
};

const FALLBACK_FRAME_W = 240;
const FALLBACK_FRAME_H = 300;
const FALLBACK_INTERVAL_MS = 160;
const FALLBACK_DELAY_MS = 4000;
const HELLO_INTERVAL_MS = 1500;

export function createLivePartnerRoom(
  rawCode,
  {
    role,
    getLocalStream,
    getLocalVideoEl,
    onPartnerOnlineChange,
    onRemoteStreamChange,
    onRemoteFrameChange,
    onRtcStatusChange,
    onCoCaptureTrigger,
  }
) {
  const clean = normalizeCode(rawCode);
  if (!clean) {
    return {
      notifyLocalStreamChanged: () => {},
      sendCoCapture: async () => false,
      reconnect: () => {},
      destroy: () => {},
    };
  }

  const partnerRole = role === 'left' ? 'right' : 'left';
  let pc = null;
  let dataChannel = null;
  let pendingCandidates = [];
  let partnerOnline = false;
  let destroyed = false;
  let negotiating = false;
  let lastOfferAt = 0;
  let lastRemoteStreamId = null;
  let isRtcConnected = false;

  let helloInterval = null;
  let fallbackStartTimer = null;
  let fallbackSendInterval = null;
  let fallbackCanvas = null;
  let fallbackCtx = null;
  let fallbackSending = false;

  const isPeerConnected = () =>
    Boolean(
      pc &&
        (pc.connectionState === 'connected' ||
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed')
    );

  const emitRemoteStream = (stream) => {
    if (destroyed) return;
    const nextId = stream?.id || null;
    if (nextId === lastRemoteStreamId) return;
    lastRemoteStreamId = nextId;
    onRemoteStreamChange?.(stream || null);
  };

  const stopFallbackSender = () => {
    if (fallbackStartTimer) {
      clearTimeout(fallbackStartTimer);
      fallbackStartTimer = null;
    }
    if (fallbackSendInterval) {
      clearInterval(fallbackSendInterval);
      fallbackSendInterval = null;
    }
  };

  const clearRemoteFallbackFrame = () => {
    if (!destroyed) {
      onRemoteFrameChange?.(null);
    }
  };

  const startFallbackSenderLoop = () => {
    if (destroyed || fallbackSendInterval || isPeerConnected()) return;

    if (!fallbackCanvas) {
      fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = FALLBACK_FRAME_W;
      fallbackCanvas.height = FALLBACK_FRAME_H;
      fallbackCtx = fallbackCanvas.getContext('2d');
    }

    fallbackSendInterval = setInterval(async () => {
      if (destroyed || !partnerOnline || isPeerConnected()) {
        if (isPeerConnected()) stopFallbackSender();
        return;
      }
      if (fallbackSending) return;

      const videoEl = getLocalVideoEl?.();
      if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight || videoEl.readyState < 2) {
        return;
      }

      try {
        fallbackSending = true;
        const srcW = videoEl.videoWidth;
        const srcH = videoEl.videoHeight;
        const srcRatio = srcW / srcH;
        const dstRatio = FALLBACK_FRAME_W / FALLBACK_FRAME_H;

        let sx = 0;
        let sy = 0;
        let sW = srcW;
        let sH = srcH;
        if (srcRatio > dstRatio) {
          sW = srcH * dstRatio;
          sx = (srcW - sW) / 2;
        } else {
          sH = srcW / dstRatio;
          sy = (srcH - sH) / 2;
        }

        fallbackCtx.drawImage(
          videoEl,
          sx,
          sy,
          sW,
          sH,
          0,
          0,
          FALLBACK_FRAME_W,
          FALLBACK_FRAME_H
        );
        const frame = fallbackCanvas.toDataURL('image/jpeg', 0.55);
        await channel.send({
          type: 'broadcast',
          event: 'video-frame',
          payload: { from: role, frame },
        });
      } catch {
        // Ignore transient frame capture/send errors
      } finally {
        fallbackSending = false;
      }
    }, FALLBACK_INTERVAL_MS);
  };

  const scheduleFallbackIfUnconnected = () => {
    if (destroyed || !partnerOnline || isPeerConnected() || fallbackStartTimer || fallbackSendInterval) {
      return;
    }
    fallbackStartTimer = setTimeout(() => {
      fallbackStartTimer = null;
      if (!destroyed && partnerOnline && !isPeerConnected()) {
        startFallbackSenderLoop();
      }
    }, FALLBACK_DELAY_MS);
  };

  const setPartnerOnline = (online) => {
    if (destroyed) return;
    if (partnerOnline !== online) {
      partnerOnline = online;
      onPartnerOnlineChange?.(online);
      if (online) {
        scheduleFallbackIfUnconnected();
      } else {
        stopFallbackSender();
        clearRemoteFallbackFrame();
      }
    }
  };

  const setStatus = (status) => {
    if (!destroyed) onRtcStatusChange?.(status);
  };

  const wireDataChannel = (dc) => {
    if (!dc) return;
    dataChannel = dc;
    dc.onmessage = (event) => {
      if (destroyed) return;
      try {
        const parsed = JSON.parse(event.data);
        if (parsed?.kind === 'co-capture' && parsed.payload) {
          onCoCaptureTrigger?.(parsed.payload);
        }
      } catch {
        // Ignore malformed messages
      }
    };
  };

  const cleanupPeer = () => {
    isRtcConnected = false;
    if (dataChannel) {
      try {
        dataChannel.onmessage = null;
        dataChannel.close();
      } catch {
        // Ignore close errors
      }
      dataChannel = null;
    }
    if (pc) {
      try {
        pc.ontrack = null;
        pc.ondatachannel = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
      } catch {
        // Ignore close errors
      }
      pc = null;
    }
    pendingCandidates = [];
    emitRemoteStream(null);
  };

  const channel = supabase.channel(`live-webrtc:${clean}`, {
    config: {
      presence: { key: role },
      broadcast: { self: false },
    },
  });

  const sendSignal = async (payload) => {
    if (destroyed) return;
    try {
      await channel.send({
        type: 'broadcast',
        event: 'signal',
        payload: { ...payload, from: role },
      });
    } catch {
      // Ignore transient broadcast error
    }
  };

  const startHelloLoop = () => {
    if (destroyed || helloInterval) return;
    helloInterval = setInterval(() => {
      if (destroyed) return;
      if (isPeerConnected()) {
        stopHelloLoop();
        return;
      }
      sendSignal({ type: 'peer-hello', role });
    }, HELLO_INTERVAL_MS);
  };

  const stopHelloLoop = () => {
    if (helloInterval) {
      clearInterval(helloInterval);
      helloInterval = null;
    }
  };

  const attachLocalTracks = (peer) => {
    const localStream = getLocalStream?.();
    const videoTracks = localStream ? localStream.getVideoTracks() : [];

    if (videoTracks.length > 0) {
      videoTracks.forEach((track) => {
        peer.addTrack(track, localStream);
      });
    } else {
      peer.addTransceiver('video', { direction: 'recvonly' });
    }
  };

  const buildPeerConnection = () => {
    cleanupPeer();
    const peer = new RTCPeerConnection(RTC_CONFIG);
    pc = peer;

    if (role === 'left') {
      const dc = peer.createDataChannel('co-capture', { ordered: true });
      wireDataChannel(dc);
    } else {
      peer.ondatachannel = (event) => {
        if (destroyed || pc !== peer) return;
        wireDataChannel(event.channel);
      };
    }

    attachLocalTracks(peer);

    peer.ontrack = (event) => {
      if (destroyed || pc !== peer) return;
      const stream =
        event.streams && event.streams[0]
          ? event.streams[0]
          : new MediaStream([event.track]);
      emitRemoteStream(stream);
      isRtcConnected = true;
      setStatus('connected');
      stopHelloLoop();
      stopFallbackSender();
      clearRemoteFallbackFrame();
    };

    peer.onicecandidate = (event) => {
      if (event.candidate && pc === peer) {
        sendSignal({ type: 'ice', candidate: event.candidate.toJSON() });
      }
    };

    const handleStateUpdate = () => {
      if (destroyed || pc !== peer) return;
      const state = peer.connectionState;
      const iceState = peer.iceConnectionState;

      if (state === 'connected' || iceState === 'connected' || iceState === 'completed') {
        isRtcConnected = true;
        setStatus('connected');
        stopHelloLoop();
        stopFallbackSender();
        clearRemoteFallbackFrame();
      } else if (state === 'connecting' || iceState === 'checking') {
        setStatus('connecting');
      } else if (iceState === 'failed') {
        setStatus('connecting');
        if (partnerOnline) {
          scheduleFallbackIfUnconnected();
        }
        try {
          peer.restartIce();
        } catch {
          // Ignore restartIce errors on older browsers
        }
        if (role === 'left' && partnerOnline && !negotiating) {
          initiateOffer();
        }
      } else if (state === 'failed' || state === 'disconnected') {
        isRtcConnected = false;
        if (partnerOnline) {
          setStatus('connecting');
          startHelloLoop();
          scheduleFallbackIfUnconnected();
        }
      }
    };

    peer.onconnectionstatechange = handleStateUpdate;
    peer.oniceconnectionstatechange = handleStateUpdate;

    return peer;
  };

  const flushPendingCandidates = async (peer) => {
    if (!peer || !peer.remoteDescription) return;
    const queue = [...pendingCandidates];
    pendingCandidates = [];
    for (const cand of queue) {
      try {
        await peer.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale candidate
      }
    }
  };

  const initiateOffer = async () => {
    if (destroyed || role !== 'left' || !partnerOnline || negotiating) return;
    negotiating = true;
    lastOfferAt = Date.now();
    setStatus('connecting');

    try {
      const peer = buildPeerConnection();
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal({ type: 'offer', sdp: peer.localDescription });
    } catch {
      setStatus('unavailable');
      scheduleFallbackIfUnconnected();
    } finally {
      negotiating = false;
    }
  };

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const isPartnerPresent = Boolean(
        state && state[partnerRole] && state[partnerRole].length > 0
      );
      setPartnerOnline(isPartnerPresent);

      if (isPartnerPresent) {
        if (role === 'left' && !pc && !negotiating) {
          initiateOffer();
        }
      } else {
        cleanupPeer();
        startHelloLoop();
        setStatus('waiting');
      }
    })
    .on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (destroyed || !payload || payload.from !== partnerRole) return;
      setPartnerOnline(true);

      if (payload.type === 'peer-hello' || payload.type === 'hello' || payload.type === 'hello-ack') {
        if (role === 'left') {
          const isMidHandshake =
            pc &&
            pc.signalingState === 'have-local-offer' &&
            Date.now() - lastOfferAt < 3500;
          if (!isPeerConnected() && !negotiating && !isMidHandshake) {
            initiateOffer();
          }
        } else if (!isPeerConnected()) {
          await sendSignal({ type: 'peer-hello-ack', role });
        }
        return;
      }

      if (payload.type === 'peer-hello-ack') {
        if (role === 'left' && !isPeerConnected() && !negotiating && Date.now() - lastOfferAt > 2500) {
          initiateOffer();
        }
        return;
      }

      if (payload.type === 'renegotiate') {
        if (role === 'left') {
          initiateOffer();
        }
        return;
      }

      if (payload.type === 'offer' && role === 'right') {
        setStatus('connecting');
        try {
          const peer = buildPeerConnection();
          await peer.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          await flushPendingCandidates(peer);
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          await sendSignal({ type: 'answer', sdp: peer.localDescription });
        } catch {
          setStatus('unavailable');
          scheduleFallbackIfUnconnected();
        }
        return;
      }

      if (payload.type === 'answer' && role === 'left' && pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          await flushPendingCandidates(pc);
        } catch {
          setStatus('unavailable');
        }
        return;
      }

      if (payload.type === 'ice' && payload.candidate) {
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch {
            // Ignore late candidate
          }
        } else {
          pendingCandidates.push(payload.candidate);
        }
      }
    })
    .on('broadcast', { event: 'video-frame' }, ({ payload }) => {
      if (destroyed || !payload || payload.from !== partnerRole) return;
      setPartnerOnline(true);
      if (!isRtcConnected && payload.frame) {
        onRemoteFrameChange?.(payload.frame);
      }
    })
    .on('broadcast', { event: 'co-capture' }, ({ payload }) => {
      if (destroyed || !payload) return;
      onCoCaptureTrigger?.(payload);
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED' && !destroyed) {
        await channel.track({ role, joinedAt: Date.now() });
        await sendSignal({ type: 'peer-hello', role });
        startHelloLoop();
      }
    });

  return {
    notifyLocalStreamChanged: async () => {
      if (destroyed || !partnerOnline) return;
      const localStream = getLocalStream?.();
      const newTrack = localStream?.getVideoTracks?.()?.[0] || null;
      const sender = pc?.getSenders?.().find((s) => s.track?.kind === 'video' || !s.track);

      if (isPeerConnected() && sender && newTrack && sender.track) {
        try {
          await sender.replaceTrack(newTrack);
          return;
        } catch {
          // Fall back to renegotiation
        }
      }

      if (role === 'left') {
        initiateOffer();
      } else {
        sendSignal({ type: 'renegotiate' });
      }
    },
    sendCoCapture: async (payload) => {
      if (destroyed) return false;
      let sentAny = false;

      if (dataChannel && dataChannel.readyState === 'open') {
        try {
          dataChannel.send(JSON.stringify({ kind: 'co-capture', payload }));
          sentAny = true;
        } catch {
          // Fall through to Supabase broadcast
        }
      }

      try {
        await channel.send({
          type: 'broadcast',
          event: 'co-capture',
          payload,
        });
        sentAny = true;
      } catch {
        // Ignore transient broadcast error
      }

      return sentAny;
    },
    reconnect: () => {
      if (destroyed) return;
      cleanupPeer();
      startHelloLoop();
      if (role === 'left') {
        initiateOffer();
      } else {
        sendSignal({ type: 'renegotiate' });
      }
    },
    destroy: () => {
      destroyed = true;
      stopHelloLoop();
      stopFallbackSender();
      cleanupPeer();
      supabase.removeChannel(channel);
    },
  };
}
