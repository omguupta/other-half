import { supabase } from '../lib/supabase';
import { normalizeCode } from './sync';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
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
      // Receive partner video even if local camera is temporarily off
      peer.addTransceiver('video', { direction: 'recvonly' });
    }

    peer.ontrack = (event) => {
      if (destroyed) return;
      const stream =
        event.streams && event.streams[0]
          ? event.streams[0]
          : new MediaStream([event.track]);
      onRemoteStreamChange?.(stream);
      setStatus('connected');
    };

    peer.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: 'ice', candidate: event.candidate.toJSON() });
      }
    };

    peer.onconnectionstatechange = () => {
      if (destroyed || pc !== peer) return;
      const state = peer.connectionState;
      if (state === 'connected') {
        setStatus('connected');
      } else if (state === 'connecting') {
        setStatus('connecting');
      } else if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        onRemoteStreamChange?.(null);
        setStatus(partnerOnline ? 'disconnected' : 'waiting');
      }
    };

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

  // Left role (Person 1) acts as deterministic WebRTC caller to prevent offer collisions
  const initiateOffer = async () => {
    if (destroyed || role !== 'left' || !partnerOnline || negotiating) return;
    negotiating = true;
    setStatus('connecting');

    try {
      const peer = buildPeerConnection();
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal({ type: 'offer', sdp: peer.localDescription });
    } catch {
      setStatus('disconnected');
    } finally {
      negotiating = false;
    }
  };

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const isPartnerPresent = Boolean(state && state[partnerRole] && state[partnerRole].length > 0);
      setPartnerOnline(isPartnerPresent);

      if (isPartnerPresent) {
        if (role === 'left' && (!pc || pc.connectionState !== 'connected')) {
          initiateOffer();
        }
      } else {
        cleanupPeer();
        setStatus('waiting');
      }
    })
    .on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (destroyed || !payload || payload.from !== partnerRole) return;
      setPartnerOnline(true);

      if (payload.type === 'hello') {
        if (role === 'left') {
          if (!pc || pc.connectionState !== 'connected') {
            initiateOffer();
          }
        } else {
          await sendSignal({ type: 'hello-ack' });
        }
        return;
      }

      if (payload.type === 'hello-ack' || payload.type === 'renegotiate') {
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
          setStatus('disconnected');
        }
        return;
      }

      if (payload.type === 'answer' && role === 'left' && pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          await flushPendingCandidates(pc);
        } catch {
          setStatus('disconnected');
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

  // Periodic hello ping while waiting so neither partner gets stuck if tabs open out of order
  const helloTimer = setInterval(() => {
    if (destroyed) return;
    if (!partnerOnline || !pc || pc.connectionState !== 'connected') {
      sendSignal({ type: 'hello' });
    }
  }, 4000);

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
      cleanupPeer();
      if (role === 'left') {
        initiateOffer();
      } else {
        sendSignal({ type: 'renegotiate' });
      }
    },
    destroy: () => {
      destroyed = true;
      clearInterval(helloTimer);
      cleanupPeer();
      supabase.removeChannel(channel);
    },
  };
}
