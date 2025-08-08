(function () {
  // ---- CONFIG ----
  // Either hardcode the Output page peer ID here, or type it into #peer-target on the page.
  // const OUTPUT_PEER_ID = "play-t01-output";
  const USE_INPUT_FIELD_FOR_TARGET = true;

  // Build a friendly peer ID for this Input page (or leave blank for random)
  const inputPeerId = "play-t01-input-" + Math.random().toString(36).slice(2, 8);

  // Cache DOM
  const xEl = document.getElementById('position-x');
  const yEl = document.getElementById('position-y');
  const zEl = document.getElementById('position-z');
  const targetEl = document.getElementById('peer-target'); // optional
  const statusEl = document.getElementById('conn-status');  // optional

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg;
    console.log("[INPUT]", msg);
  }

  // PeerJS init (use your own PeerJS server if needed)
  const peer = new Peer(inputPeerId, {
    debug: 2
    // host, port, path if you self-host PeerServer
  });

  let conn = null;
  let lastSent = { x: null, y: null, z: null };
  let rafQueued = false;
  let pendingPayload = null;

  function connectToOutput(targetId) {
    if (!targetId) return setStatus("❌ No target peer ID");
    if (conn && conn.open) conn.close();

    setStatus(`Connecting to ${targetId}...`);
    conn = peer.connect(targetId, { reliable: true });

    conn.on('open', () => {
      setStatus(`✅ Connected to ${targetId}`);
      // Send a hello & current values (so output snaps to current sliders)
      sendNow({ type: 'hello', from: inputPeerId });
      sendCurrent();
    });

    conn.on('close', () => setStatus('🔌 Disconnected'));
    conn.on('error', (e) => setStatus('⚠️ Conn error: ' + e));
    conn.on('data', (d) => {
      // (Optional) handle acks or requests from output
      // console.log('[INPUT] got', d);
      if (d && d.type === 'request-current') sendCurrent();
    });
  }

  peer.on('open', (id) => {
    setStatus(`Input peer ready: ${id}`);
    const target = USE_INPUT_FIELD_FOR_TARGET ? (targetEl && targetEl.value.trim()) : (window.OUTPUT_PEER_ID || 'play-t01-output');
    if (target) connectToOutput(target);
  });

  peer.on('error', (e) => setStatus('⚠️ Peer error: ' + e));

  if (USE_INPUT_FIELD_FOR_TARGET && targetEl) {
    targetEl.addEventListener('change', () => connectToOutput(targetEl.value.trim()));
  }

  // Throttled send using rAF so trackpads don't spam
  function queueSend(payload) {
    pendingPayload = payload;
    if (!rafQueued) {
      rafQueued = true;
      requestAnimationFrame(() => {
        rafQueued = false;
        if (pendingPayload) {
          sendNow(pendingPayload);
          pendingPayload = null;
        }
      });
    }
  }

  function sendNow(payload) {
    if (conn && conn.open) {
      conn.send(payload);
    } else {
      setStatus('⚠️ Not connected');
    }
  }

  function sendCurrent() {
    const x = parseFloat(xEl?.value ?? '0') || 0;
    const y = parseFloat(yEl?.value ?? '0') || 0;
    const z = parseFloat(zEl?.value ?? '0') || 0;
    lastSent = { x, y, z };
    sendNow({ type: 'position', x, y, z });
  }

  function maybeSendPosition() {
    const x = parseFloat(xEl?.value ?? '0') || 0;
    const y = parseFloat(yEl?.value ?? '0') || 0;
    const z = parseFloat(zEl?.value ?? '0') || 0;

    // Only send when changed
    if (x !== lastSent.x || y !== lastSent.y || z !== lastSent.z) {
      lastSent = { x, y, z };
      queueSend({ type: 'position', x, y, z });
    }
  }

  // Attach events
  [xEl, yEl, zEl].forEach((el) => {
    if (!el) return;
    // 'input' = live updates while dragging, 'change' = after release
    el.addEventListener('input', maybeSendPosition, { passive: true });
    el.addEventListener('change', maybeSendPosition, { passive: true });
  });

  // Optional: ping every 10s so the Output can request state if it missed anything
  setInterval(() => {
    if (conn && conn.open) sendNow({ type: 'ping', ts: Date.now() });
  }, 10000);
})();