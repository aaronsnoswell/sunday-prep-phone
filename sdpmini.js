// Camera pairing: squeeze a WebRTC data-channel offer/answer into a short
// code that fits an easy-to-scan QR code, and rebuild it on the other side.
// Shared by the PC app (static/) and the phone page (receiver/, a copy).
//
//   SP1.<ice-ufrag>.<ice-pwd>.<dtls fingerprint, base64url>.<host:port,...>
//
// Only LAN ("host") candidates are kept: the songs go straight across the
// home Wi-Fi, and no STUN/TURN/relay server is ever involved.
const SDPMini = (() => {
  const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

  function pack(sdp) {
    const g = re => (sdp.match(re) || [])[1];
    const ufrag = g(/a=ice-ufrag:(\S+)/), pwd = g(/a=ice-pwd:(\S+)/), fp = g(/a=fingerprint:sha-256 (\S+)/i);
    if (!ufrag || !pwd || !fp) throw new Error("unexpected connection details");
    const cands = [];
    for (const m of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gi)) {
      const host = m[1];
      if (host.includes(":") || host.startsWith("169.254.")) continue;   // IPv6, link-local
      const c = `${host}:${m[2]}`;
      if (!cands.includes(c)) cands.push(c);
    }
    return ["SP1", ufrag, pwd, b64u(fp.split(":").map(h => parseInt(h, 16))), cands.join(",")].join(".");
  }

  function unpack(code, type) {
    const parts = String(code).trim().split(".");
    if (parts[0] !== "SP1" || parts.length < 5) throw new Error("That isn't a Sunday Prep pairing code.");
    const [, ufrag, pwd, fpb] = parts;
    const cands = parts.slice(4).join(".").split(",").filter(Boolean);   // mDNS names contain dots
    const fp = [...unb64u(fpb)].map(b => b.toString(16).padStart(2, "0").toUpperCase()).join(":");
    const L = ["v=0", `o=- ${Math.floor(Math.random() * 1e15)} 2 IN IP4 127.0.0.1`, "s=-", "t=0 0",
      "a=group:BUNDLE 0", "a=msid-semantic: WMS",
      "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0"];
    cands.forEach((c, i) => {
      const k = c.lastIndexOf(":");
      L.push(`a=candidate:${i + 1} 1 udp ${2122260223 - i} ${c.slice(0, k)} ${c.slice(k + 1)} typ host generation 0`);
    });
    L.push(`a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, "a=ice-options:trickle",
      `a=fingerprint:sha-256 ${fp}`, `a=setup:${type === "offer" ? "actpass" : "active"}`,
      "a=mid:0", "a=sctp-port:5000", "a=max-message-size:262144");
    return {type, sdp: L.join("\r\n") + "\r\n"};
  }

  function gathered(pc, ms = 4000) {
    return new Promise(res => {
      if (pc.iceGatheringState === "complete") return res();
      const t = setTimeout(res, ms);
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); }
      });
    });
  }

  return {pack, unpack, gathered};
})();
