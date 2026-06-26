/**
 * WebRTC configuration and optimization utilities.
 */

export const STUN_SERVERS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun2.l.google.com:19302',
  'stun:stun3.l.google.com:19302',
  'stun:stun4.l.google.com:19302',
];

export const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    {
      urls: STUN_SERVERS,
    },
  ],
};

/**
 * Optimizes an SDP string by stripping out unnecessary lines (e.g. IPv6 candidates,
 * audio/video configurations) to make the SDP smaller and easier to represent in QR codes.
 */
export function optimizeSDP(sdp: string): string {
  if (!sdp) return '';
  const lines = sdp.split('\r\n');
  const optimizedLines = lines.filter((line) => {
    // Strip out IPv6 and relay candidates
    if (line.startsWith('a=candidate:')) {
      const isIPv6 = line.includes('IP6') || line.includes(':type ipv6:');
      const isRelay = line.includes('typ relay');
      if (isIPv6 || isRelay) return false;
    }
    // Strip out media tracks we don't have (we only use data channel)
    if (
      line.startsWith('m=audio') ||
      line.startsWith('m=video') ||
      line.startsWith('a=rtpmap') ||
      line.startsWith('a=fmtp') ||
      line.startsWith('a=ssrc') ||
      line.startsWith('a=rtcp')
    ) {
      return false;
    }
    return line.trim().length > 0;
  });
  return optimizedLines.join('\r\n');
}

/**
 * Encodes SDP into a compact string format.
 * Compresses standard keys and encodes to base64.
 */
export function encodeSDP(sdp: string, peerName: string, deviceType: string): string {
  const optimized = optimizeSDP(sdp);
  const data = {
    s: optimized,
    n: peerName,
    t: deviceType,
  };
  const jsonStr = JSON.stringify(data);
  // Base64 encoding for safe transport
  if (typeof btoa !== 'undefined') {
    return btoa(unescape(encodeURIComponent(jsonStr)));
  }
  return Buffer.from(jsonStr).toString('base64');
}

/**
 * Decodes compressed SDP string format.
 */
export function decodeSDP(encoded: string): { sdp: string; name: string; deviceType: string } | null {
  try {
    let jsonStr = '';
    if (typeof atob !== 'undefined') {
      jsonStr = decodeURIComponent(escape(atob(encoded)));
    } else {
      jsonStr = Buffer.from(encoded, 'base64').toString('utf-8');
    }
    const data = JSON.parse(jsonStr);
    return {
      sdp: data.s,
      name: data.n,
      deviceType: data.t || 'desktop',
    };
  } catch (err) {
    console.error('Failed to decode SDP:', err);
    return null;
  }
}

/**
 * Generates a fun, unique device name.
 */
export function generateDeviceName(): string {
  const adjectives = [
    'Speedy',
    'Swift',
    'Quantum',
    'Sonic',
    'Silent',
    'Cosmic',
    'Hyper',
    'Clever',
    'Vibrant',
    'Nimbus',
    'Nebula',
    'Solar',
    'Galactic',
    'Astral',
    'Pixel',
    'Turbo',
  ];
  const nouns = [
    'Falcon',
    'Cheetah',
    'Panda',
    'Fox',
    'Eagle',
    'Comet',
    'Wave',
    'Pulse',
    'Beacon',
    'Link',
    'Node',
    'Vertex',
    'Strobe',
    'Spark',
    'Orbit',
    'Vortex',
  ];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${adj} ${noun} ${num}`;
}
