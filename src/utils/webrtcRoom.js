import { supabase } from '../lib/supabase';
import { normalizeCode } from './sync';

// Optional: Paste free credentials from https://www.metered.ca/tools/openrelay/ if hostel Wi-Fi blocks P2P UDP
const TURN_SERVERS = [
  // {
  //   urls: 'turn:global.relay.metered.ca:80',
  //   username: 'YOUR_METERED_USERNAME',
  //   credential: 'YOUR_METERED_PASSWORD',
  // },
  // {
  //   urls: 'turn:global.relay.metered.ca:443?transport=tcp',
  //   username: 'YOUR_METERED_USERNAME',
  //   credential: 'YOUR_METERED_PASSWORD',
  // },
];

const RTC_CONFIG = {
  iceCandidatePoolSize: 2,
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    ...TURN_SERVERS,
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
  let recoveryTimer = null;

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

  const clearRecoveryTimer = () => {
    if (recoveryTimer) {
      clearTimeout(recoveryTimer);
      recoveryTimer = null;
    }
  };

  const cleanupPeer = () => {
    clearRecoveryTimer();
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

  const isPeerHealthyOrConnecting = () => {
    if (!pc) return false;
    return pc.connectionState === 'connected' || pc.connectionState === 'connecting';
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

      const emitStream = () => {
        if (!destroyed && pc === peer) {
          onRemoteStreamChange?.(stream);
          setStatus('connected');
        }
      };

      emitStream();
      if (event.track) {
        event.track.onunmute = emitStream;
      }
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
        clearRecoveryTimer();
        setStatus('connected');
      } else if (state === 'connecting' || iceState === 'checking') {
        setStatus('connecting');
      } else if (
        state === 'disconnected' ||
        state === 'failed' ||
        iceState === 'failed' ||
        iceState === 'disconnected'
      ) {
        setStatus(partnerOnline ? 'disconnected' : 'waiting');
        if (!recoveryTimer && partnerOnline) {
          recoveryTimer = setTimeout(() => {
            recoveryTimer = null;
            if (destroyed || !partnerOnline) return;
            if (role === 'left') {
              initiateOffer(true);
            } else {
              sendSignal({ type: 'renegotiate' });
            }
          }, 2500);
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

  const initiateOffer = async (forceRestart = false) => {
    if (destroyed || role !== 'left' || !partnerOnline || negotiating) return;
    if (!forceRestart && isPeerHealthyOrConnecting()) return;

    negotiating = true;
    setStatus('connecting');

    try {
      const peer = buildPeerConnection();
      const offer = await peer.createOffer({ iceRestart: forceRestart });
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
      const isPartnerPresent = Boolean(
        state && state[partnerRole] && state[partnerRole].length > 0
      );
      setPartnerOnline(isPartnerPresent);

      if (isPartnerPresent) {
        if (role === 'left' && !isPeerHealthyOrConnecting()) {
          initiateOffer(false);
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
          if (!isPeerHealthyOrConnecting()) {
            initiateOffer(false);
          }
        } else {
          await sendSignal({ type: 'hello-ack' });
        }
        return;
      }

      if (payload.type === 'hello-ack') {
        if (role === 'left' && !isPeerHealthyOrConnecting()) {
          initiateOffer(false);
        }
        return;
      }

      if (payload.type === 'renegotiate') {
        if (role === 'left') {
          initiateOffer(true);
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

  const helloTimer = setInterval(() => {
    if (destroyed) return;
    if (!partnerOnline || !isPeerHealthyOrConnecting()) {
      sendSignal({ type: 'hello' });
    }
  }, 3000);

  return {
    notifyLocalStreamChanged: () => {
      if (destroyed || !partnerOnline) return;
      if (role === 'left') {
        initiateOffer(true);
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
        initiateOffer(true);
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
