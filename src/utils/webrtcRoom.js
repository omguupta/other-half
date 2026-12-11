import { supabase } from '../lib/supabase';
import { normalizeCode } from './sync';

const RTC_CONFIG = {
  iceCandidatePoolSize: 1,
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
  let pendingCandidates = [];
  let partnerOnline = false;
  let destroyed = false;
  let negotiating = false;
  let attemptedInitialOffer = false;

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

  const cleanupPeer = () => {
    if (pc) {
      try {
        pc.ontrack = null;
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
    if (!destroyed) onRemoteStreamChange?.(null);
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
      onRemoteStreamChange?.(stream);
      setStatus('connected');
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

  const initiateOffer = async () => {
    if (destroyed || role !== 'left' || !partnerOnline || negotiating) return;
    negotiating = true;
    attemptedInitialOffer = true;
    setStatus('connecting');

    try {
      const peer = buildPeerConnection();
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal({ type: 'offer', sdp: peer.localDescription });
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
          if (!attemptedInitialOffer) {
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
    notifyLocalStreamChanged: () => {
      if (destroyed || !partnerOnline) return;
      if (role === 'left') {
        initiateOffer();
      } else {
        sendSignal({ type: 'renegotiate' });
      }
    },
    sendCoCapture: async (payload) => {
      if (destroyed) return false;
      try {
        await channel.send({
          type: 'broadcast',
          event: 'co-capture',
          payload,
        });
        return true;
      } catch {
        return false;
      }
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
