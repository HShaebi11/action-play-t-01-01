(function () {
    // ---- CONFIG ----
    const outputPeerId = "play-t01-output";
  
    // Three.js boot
    const mount = document.getElementById('three-root') || document.body;
  
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111111);
  
    const camera = new THREE.PerspectiveCamera(60, mount.clientWidth / mount.clientHeight, 0.1, 1000);
    camera.position.set(0, 1.2, 3);
  
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);
  
    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(2, 3, 4);
    scene.add(dir);
  
    // A basic cube
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x66ccff, metalness: 0.2, roughness: 0.5 });
    const cube = new THREE.Mesh(geo, mat);
    scene.add(cube);
  
    // Handle resize
    function onResize() {
      const w = mount.clientWidth, h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);
  
    // Animate
    function tick() {
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    }
    tick();
  
    // PeerJS (Output acts as receiver)
    const statusEl = document.getElementById('conn-status'); // optional
    function setStatus(msg) {
      if (statusEl) statusEl.textContent = msg;
      console.log("[OUTPUT]", msg);
    }
  
    const peer = new Peer(outputPeerId, { debug: 2 });
  
    let activeConn = null;
  
    peer.on('open', (id) => setStatus('Output peer ready: ' + id));
    peer.on('error', (e) => setStatus('⚠️ Peer error: ' + e));
  
    peer.on('connection', (conn) => {
      // If multiple inputs connect, you can choose to accept the latest
      if (activeConn && activeConn.open) activeConn.close();
      activeConn = conn;
  
      setStatus('Incoming connection from ' + conn.peer);
  
      conn.on('open', () => {
        setStatus('✅ Connected to ' + conn.peer);
        // Ask sender to resend current state
        conn.send({ type: 'request-current' });
      });
  
      conn.on('close', () => setStatus('🔌 Disconnected'));
      conn.on('error', (e) => setStatus('⚠️ Conn error: ' + e));
  
      conn.on('data', (data) => {
        if (!data || typeof data !== 'object') return;
  
        switch (data.type) {
          case 'hello':
            // optional
            break;
          case 'position': {
            // Update cube position safely
            const x = Number(data.x) || 0;
            const y = Number(data.y) || 0;
            const z = Number(data.z) || 0;
            cube.position.set(x, y, z);
            break;
          }
          case 'ping':
            // optional: could reply or ignore
            break;
          default:
            // ignore unknown
            break;
        }
      });
    });
  })();