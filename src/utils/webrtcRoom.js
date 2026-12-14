import { supabase } from '../lib/supabase';
import { normalizeCode } from './sync';

const RTC_CONFIG = {
  iceCandidatePoolSize: 2,
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

export function createLivePartnerRoom(
  rawCode,
  {
    role,
    getLocalStream,
    onPartnerOnlineChange,
    onRemoteStreamChange,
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
  let attemptedInitialOffer = false;
  let lastOfferAt = 0;
  let lastRemoteStreamId = null;
  let retryTimer = null;

  const emitRemoteStream = (stream) => {
    if (destroyed) return;
    const nextId = stream?.id || null;
    if (nextId === lastRemoteStreamId) return;
    lastRemoteStreamId = nextId;
    onRemoteStreamChange?.(stream || null);
  };

  const setPartnerOnline = (online) => {
    if (destroyed) return;
    if (partnerOnline !== online) {
      partnerOnline = online;
      onPartnerOnlineChange?.(online);
    }
  };

  const setStatus = (status) => {
    if (!destroyed) onRtcStatusChange?.(status);
  };

  const clearRetryTimer = () => {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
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
    clearRetryTimer();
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

    const localStream = getLocalStream?.();
    const videoTracks = localStream ? localStream.getVideoTracks() : [];

    if (videoTracks.length > 0) {
      videoTracks.forEach((track) => {
        peer.addTrack(track, localStream);
      });
    } else {
      peer.addTransceiver('video', { direction: 'recvonly' });
    }

    peer.ontrack = (event) => {
      if (destroyed || pc !== peer) return;
      const stream =
        event.streams && event.streams[0]
          ? event.streams[0]
          : new MediaStream([event.track]);
      emitRemoteStream(stream);
      setStatus('connected');
      clearRetryTimer();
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
        setStatus('connected');
        clearRetryTimer();
      } else if (state === 'connecting' || iceState === 'checking') {
        setStatus('connecting');
      } else if (state === 'failed' || iceState === 'failed') {
        setStatus('unavailable');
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

  const scheduleOfferRetry = () => {
    clearRetryTimer();
    retryTimer = setTimeout(() => {
      if (destroyed || !partnerOnline || role !== 'left') return;
      const connected =
        pc &&
        (pc.connectionState === 'connected' ||
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed');
      if (!connected && !negotiating) {
        initiateOffer();
      }
    }, 3500);
  };

  const initiateOffer = async () => {
    if (destroyed || role !== 'left' || !partnerOnline || negotiating) return;
    negotiating = true;
    attemptedInitialOffer = true;
    lastOfferAt = Date.now();
    setStatus('connecting');

    try {
      const peer = buildPeerConnection();
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal({ type: 'offer', sdp: peer.localDescription });
      scheduleOfferRetry();
    } catch {
      setStatus('unavailable');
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
        if (role === 'left' && !attemptedInitialOffer) {
          initiateOffer();
        }
      } else {
        attemptedInitialOffer = false;
        cleanupPeer();
        setStatus('waiting');
      }
    })
    .on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (destroyed || !payload || payload.from !== partnerRole) return;
      setPartnerOnline(true);

      if (payload.type === 'hello') {
        if (role === 'left') {
          const connected =
            pc &&
            (pc.connectionState === 'connected' ||
              pc.iceConnectionState === 'connected' ||
              pc.iceConnectionState === 'completed');
          if (!connected && !negotiating && Date.now() - lastOfferAt > 900) {
            initiateOffer();
          }
        } else {
          await sendSignal({ type: 'hello-ack' });
        }
        return;
      }

      if (payload.type === 'hello-ack') {
        if (role === 'left' && !attemptedInitialOffer) {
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
    .on('broadcast', { event: 'co-capture' }, ({ payload }) => {
      if (destroyed || !payload) return;
      onCoCaptureTrigger?.(payload);
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED' && !destroyed) {
        await channel.track({ role, joinedAt: Date.now() });
        await sendSignal({ type: 'hello' });
      }
    });

  return {
    notifyLocalStreamChanged: async () => {
      if (destroyed || !partnerOnline) return;
      const localStream = getLocalStream?.();
      const newTrack = localStream?.getVideoTracks?.()?.[0] || null;
      const sender = pc?.getSenders?.().find((s) => s.track?.kind === 'video' || !s.track);
      const isConnected =
        pc &&
        (pc.connectionState === 'connected' ||
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed');

      // Prefer seamless track replacement without tearing down the active call
      if (isConnected && sender && newTrack && sender.track) {
        try {
          await sender.replaceTrack(newTrack);
          return;
        } catch {
          // Fall back to renegotiation below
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
      attemptedInitialOffer = false;
      cleanupPeer();
      if (role === 'left') {
        initiateOffer();
      } else {
        sendSignal({ type: 'renegotiate' });
      }
    },
    destroy: () => {
      destroyed = true;
      cleanupPeer();
      supabase.removeChannel(channel);
    },
  };
}
