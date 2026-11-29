(function () {
  var J = window.Jingge;
  var stage = document.getElementById("stage");
  var goBtn = document.getElementById("go");
  var prompt = document.getElementById("prompt");
  var note = document.getElementById("note");
  var bpmEl = document.getElementById("bpm");
  var rate = document.getElementById("rate");
  var bar = document.getElementById("bar");
  var back = document.querySelector(".back");

  var COPY = {
    t: {
      title: "木魚 · 經閣",
      back: "經閣",
      note: "殿裡由緩入急。課誦取不緩不急的一下一下。",
      prompt: "點一下，就一直敲",
      go: "開啟",
      stop: "止住",
      slow: "起腔",
      mid: "課誦",
      fast: "持咒",
      bpm: "每分",
      fail: "這個畫面需要瀏覽器的三維繪製。",
      stage: "殿內木魚"
    },
    s: {
      title: "木鱼 · 经阁",
      back: "经阁",
      note: "殿里由缓入急。课诵取不缓不急的一下一下。",
      prompt: "点一下，就一直敲",
      go: "开启",
      stop: "止住",
      slow: "起腔",
      mid: "课诵",
      fast: "持咒",
      bpm: "每分",
      fail: "这个画面需要浏览器的三维绘制。",
      stage: "殿内木鱼"
    }
  };

  function text() {
    return COPY[J && J.lang() === "s" ? "s" : "t"];
  }

  function zhCount(n) {
    return J && J.zhNum ? J.zhNum(n) : String(n);
  }

  function applyLang() {
    var t = text();
    document.title = t.title;
    document.documentElement.lang = t === COPY.s ? "zh-Hans" : "zh-Hant";
    back.textContent = t.back;
    note.textContent = t.note;
    prompt.textContent = t.prompt;
    goBtn.textContent = running ? t.stop : t.go;
    document.getElementById("pace-slow").textContent = t.slow;
    document.getElementById("pace-mid").textContent = t.mid;
    document.getElementById("pace-fast").textContent = t.fast;
    bpmEl.textContent = t.bpm + zhCount(bpm);
    stage.setAttribute("aria-label", t.stage);
  }

  if (!window.THREE) {
    document.body.innerHTML = '<p class="fail">' + text().fail + "</p>";
    return;
  }

  var THREE = window.THREE;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var bpm = 80;
  var running = false;
  var audio = null;
  var master = null;
  var nextTime = 0;
  var hits = [];
  var fishHome = new THREE.Vector3(0.02, 0.78, 0.15);
  var fishScale = 0.62;

  var renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color("#100c09");
  scene.fog = new THREE.Fog("#100c09", 5.5, 16);

  var camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.08, 40);
  camera.position.set(0.06, 1.32, 3.05);

  var fish = new THREE.Group();
  var mallet = new THREE.Group();
  var smoke;

  function canvasTex(size, draw) {
    var c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"), size);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  function bumpTex(size, draw) {
    var c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"), size);
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  }

  function softDot() {
    return canvasTex(64, function (g, n) {
      var rg = g.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2);
      rg.addColorStop(0, "rgba(255,255,255,0.9)");
      rg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg;
      g.fillRect(0, 0, n, n);
    });
  }

  function lacquerMaps() {
    var color = canvasTex(1024, function (g, n) {
      g.fillStyle = "#7c261c";
      g.fillRect(0, 0, n, n);
      var i, y, x;
      for (i = 0; i < 90; i++) {
        g.strokeStyle = "rgba(48,12,8," + (0.05 + Math.random() * 0.1) + ")";
        g.lineWidth = 1;
        g.beginPath();
        y = Math.random() * n;
        g.moveTo(0, y);
        g.bezierCurveTo(n * 0.3, y + 18, n * 0.6, y - 14, n, y + 6);
        g.stroke();
      }
      for (y = 40; y < n; y += 46) {
        for (x = (y / 46) % 2 ? 18 : 40; x < n; x += 54) {
          g.beginPath();
          g.strokeStyle = "rgba(255,196,140,0.16)";
          g.lineWidth = 2;
          g.arc(x, y, 20, Math.PI * 1.05, Math.PI * 1.95);
          g.stroke();
          g.strokeStyle = "rgba(40,8,6,0.35)";
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(x, y + 1, 20, Math.PI * 1.08, Math.PI * 1.92);
          g.stroke();
        }
      }
      for (i = 0; i < 40; i++) {
        g.fillStyle = "rgba(212,168,90," + (0.15 + Math.random() * 0.35) + ")";
        g.fillRect(Math.random() * n, Math.random() * n, 2, 6);
      }
    });
    var bump = bumpTex(1024, function (g, n) {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, n, n);
      var y, x;
      for (y = 40; y < n; y += 46) {
        for (x = (y / 46) % 2 ? 18 : 40; x < n; x += 54) {
          g.strokeStyle = "#d0d0d0";
          g.lineWidth = 3;
          g.beginPath();
          g.arc(x, y, 20, Math.PI * 1.05, Math.PI * 1.95);
          g.stroke();
        }
      }
    });
    return { color: color, bump: bump };
  }

  function plankTex() {
    var tex = canvasTex(512, function (g, n) {
      g.fillStyle = "#3a291c";
      g.fillRect(0, 0, n, n);
      var x, i, y;
      for (x = 0; x < n; x += 64) {
        g.fillStyle = x % 128 === 0 ? "#4a3424" : "#2e2016";
        g.fillRect(x, 0, 62, n);
        g.strokeStyle = "rgba(0,0,0,0.35)";
        g.strokeRect(x, 0, 62, n);
        for (i = 0; i < 8; i++) {
          y = Math.random() * n;
          g.strokeStyle = "rgba(90,60,36,0.35)";
          g.beginPath();
          g.moveTo(x + 4, y);
          g.lineTo(x + 56, y + 8);
          g.stroke();
        }
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 18);
    return tex;
  }

  function brocadeTex() {
    return canvasTex(512, function (g, n) {
      g.fillStyle = "#6a1c22";
      g.fillRect(0, 0, n, n);
      g.strokeStyle = "rgba(212,168,90,0.45)";
      g.lineWidth = 2;
      var i;
      for (i = 20; i < n; i += 36) {
        g.strokeRect(i, i, n - i * 2, n - i * 2);
      }
      g.beginPath();
      g.arc(n / 2, n / 2, 70, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(n / 2, n / 2, 18, 0, Math.PI * 2);
      g.stroke();
    });
  }

  var maps = lacquerMaps();
  var lacquer = new THREE.MeshPhysicalMaterial({
    map: maps.color,
    bumpMap: maps.bump,
    bumpScale: 0.07,
    roughness: 0.38,
    metalness: 0.06,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
    sheen: 0.45,
    sheenColor: new THREE.Color("#ffb089")
  });
  var gold = new THREE.MeshStandardMaterial({
    color: "#c6a15a",
    metalness: 0.72,
    roughness: 0.32
  });
  var darkWood = new THREE.MeshStandardMaterial({ color: "#3a2418", roughness: 0.82, metalness: 0.04 });
  var hollow = new THREE.MeshStandardMaterial({ color: "#140806", roughness: 1 });
  var cloth = new THREE.MeshStandardMaterial({ map: brocadeTex(), roughness: 0.92 });
  var stone = new THREE.MeshStandardMaterial({ color: "#6e655c", roughness: 0.9 });
  var buddhaGold = new THREE.MeshStandardMaterial({ color: "#c6a15a", metalness: 0.42, roughness: 0.48 });

  function shapeFish() {
    var geo = new THREE.SphereGeometry(1, 72, 52);
    var pos = geo.attributes.position;
    var i, x, y, z, front, dent;
    for (i = 0; i < pos.count; i++) {
      x = pos.getX(i);
      y = pos.getY(i);
      z = pos.getZ(i);
      front = THREE.MathUtils.smoothstep(z, 0.15, 0.85);
      dent = front * THREE.MathUtils.smoothstep(y, -0.05, 0.45) * (1 - Math.min(1, Math.abs(x) * 1.15));
      z -= dent * 0.34;
      y -= dent * 0.22;
      if (y < 0) y *= 0.78;
      var tail = THREE.MathUtils.smoothstep(-z, 0.15, 1);
      x *= 1 - tail * 0.62;
      y = y * (1 - tail * 0.4) - tail * 0.05;
      var crown = THREE.MathUtils.smoothstep(y, 0.35, 0.9) * (1 - front);
      y += crown * 0.06;
      pos.setXYZ(i, x * 1.08, y * 0.8, z * 0.96);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function buildFish() {
    var body = new THREE.Mesh(shapeFish(), lacquer);
    body.castShadow = true;
    body.receiveShadow = true;
    fish.add(body);

    var cave = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 18), hollow);
    cave.scale.set(1.45, 0.32, 0.42);
    cave.position.set(0, 0.34, 0.48);
    fish.add(cave);

    var lip = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.028, 12, 40), gold);
    lip.scale.set(1.55, 0.48, 0.72);
    lip.position.set(0, 0.36, 0.52);
    fish.add(lip);

    [-1, 1].forEach(function (side) {
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), gold);
      eye.position.set(side * 0.38, 0.18, 0.72);
      fish.add(eye);
    });

    var tail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 10, 28, Math.PI * 1.35), lacquer);
    tail.rotation.set(0.9, -0.4, 1.1);
    tail.position.set(-0.55, 0.08, -0.55);
    fish.add(tail);

    var cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.16, 40), cloth);
    cushion.position.y = -0.78;
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    fish.add(cushion);

    var stand = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.1, 0.92), darkWood);
    stand.position.y = -0.9;
    stand.receiveShadow = true;
    fish.add(stand);

    var edge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 0.96), gold);
    edge.position.y = -0.84;
    fish.add(edge);

    fish.position.copy(fishHome);
    scene.add(fish);
  }

  function buildMallet() {
    mallet.position.set(0.78, 0.52, 1.55);
    var headPos = new THREE.Vector3(-0.5, 0.68, -0.9);
    var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1, 12), darkWood);
    handle.position.copy(headPos).multiplyScalar(0.5);
    handle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), headPos.clone().normalize());
    handle.scale.y = headPos.length();
    handle.castShadow = true;
    mallet.add(handle);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 16), lacquer);
    head.scale.set(0.9, 0.72, 1.05);
    head.position.copy(headPos);
    head.castShadow = true;
    mallet.add(head);
    scene.add(mallet);
  }

  function pillar(x, z) {
    var g = new THREE.Group();
    var shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.6, 16), darkWood);
    shaft.position.y = 1.8;
    shaft.castShadow = true;
    g.add(shaft);
    var band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16), gold);
    band.position.y = 3.15;
    g.add(band);
    var base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.16, 16), stone);
    base.position.y = 0.08;
    g.add(base);
    g.position.set(x, 0, z);
    scene.add(g);
  }

  function buildHall() {
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 22), new THREE.MeshStandardMaterial({
      map: plankTex(),
      roughness: 0.9
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    scene.add(floor);

    var z;
    for (z = 1.2; z >= -9.2; z -= 2.6) {
      pillar(-2.15, z);
      pillar(2.15, z);
    }

    var beam = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 0.28), darkWood);
    var bz;
    for (bz = 1.2; bz >= -9.2; bz -= 2.6) {
      var b = beam.clone();
      b.position.set(0, 3.55, bz);
      scene.add(b);
    }
    var ridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 12), darkWood);
    ridge.position.set(0, 3.7, -4);
    scene.add(ridge);

    var ceiling = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 14), new THREE.MeshStandardMaterial({ color: "#1a120e", roughness: 1 }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 3.85, -4);
    scene.add(ceiling);

    var wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2), new THREE.MeshStandardMaterial({ color: "#231810", roughness: 1 }));
    wall.position.set(0, 2, -11.2);
    scene.add(wall);

    buildAltar();
    buildBuddha();
    buildLantern(-1.15, 2.7, -1.2);
    buildLantern(1.15, 2.7, -3.6);
    buildSmoke();
  }

  function buildAltar() {
    var table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 0.7), darkWood);
    table.position.set(0, 0.36, -2.35);
    table.castShadow = true;
    table.receiveShadow = true;
    scene.add(table);
    var top = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.04, 0.8), gold);
    top.position.set(0, 0.74, -2.35);
    scene.add(top);

    var censer = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.18, 16), gold);
    censer.position.set(0, 0.88, -2.35);
    scene.add(censer);
    [-0.08, 0, 0.08].forEach(function (x) {
      var stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), new THREE.MeshStandardMaterial({ color: "#c4552a", emissive: "#5a2410", emissiveIntensity: 0.4 }));
      stick.position.set(x, 1.08, -2.35);
      scene.add(stick);
    });

    var book = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.28), new THREE.MeshStandardMaterial({ color: "#efe0c2", roughness: 0.85 }));
    book.position.set(-0.55, 0.95, 0.15);
    book.rotation.y = -0.3;
    scene.add(book);

    var bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), gold);
    bell.position.set(0.62, 0.98, 0.22);
    scene.add(bell);
  }

  function buildBuddha() {
    var g = new THREE.Group();
    var seat = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.28, 24), stone);
    seat.position.y = 0.7;
    g.add(seat);
    var petalGeo = new THREE.SphereGeometry(0.22, 10, 8);
    petalGeo.scale(1, 0.35, 1.6);
    var p;
    for (p = 0; p < 10; p++) {
      var petal = new THREE.Mesh(petalGeo, buddhaGold);
      var a = (p / 10) * Math.PI * 2;
      petal.position.set(Math.cos(a) * 0.55, 0.9, Math.sin(a) * 0.55);
      petal.lookAt(0, 0.9, 0);
      g.add(petal);
    }
    var robe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), buddhaGold);
    robe.scale.set(1, 1.15, 0.85);
    robe.position.y = 1.45;
    g.add(robe);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), buddhaGold);
    head.position.y = 1.95;
    g.add(head);
    var usn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), buddhaGold);
    usn.position.y = 2.1;
    g.add(usn);
    var halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 8, 40), gold);
    halo.position.y = 1.98;
    g.add(halo);
    g.position.set(0, 0, -9.4);
    scene.add(g);
  }

  function buildLantern(x, y, z) {
    var g = new THREE.Group();
    var shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.14, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: "#ffd7a1", emissive: "#ff9a3c", emissiveIntensity: 1.4, roughness: 0.45 })
    );
    g.add(shade);
    var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 6), darkWood);
    cap.position.y = 0.16;
    g.add(cap);
    g.position.set(x, y, z);
    scene.add(g);
    var light = new THREE.PointLight("#ffb15e", 6, 7, 2);
    light.position.set(x, y, z);
    scene.add(light);
  }

  function buildSmoke() {
    var n = 40;
    var pos = new Float32Array(n * 3);
    smoke = { pos: pos, seeds: [], n: n };
    var i;
    for (i = 0; i < n; i++) {
      smoke.seeds.push({
        x: (Math.random() - 0.5) * 0.12,
        z: -2.35 + (Math.random() - 0.5) * 0.08,
        y: Math.random() * 1.4,
        s: 0.15 + Math.random() * 0.25
      });
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      map: softDot(),
      color: "#efe2cc",
      size: 0.16,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    scene.add(new THREE.Points(geo, mat));
  }

  function lights() {
    scene.add(new THREE.HemisphereLight("#3a2a22", "#0c0907", 0.45));
    var spot = new THREE.SpotLight("#ffe0bf", 7, 9, 0.62, 0.8, 1);
    spot.position.set(0.8, 2.8, 2.2);
    spot.target.position.set(0, 0.7, 0.1);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0008;
    scene.add(spot);
    scene.add(spot.target);
    var buddhaLight = new THREE.PointLight("#e7c27a", 4, 6, 2);
    buddhaLight.position.set(0, 2.2, -8.2);
    scene.add(buddhaLight);
  }

  buildFish();
  buildMallet();
  buildHall();
  lights();
  camera.lookAt(0, 0.78, -2.6);

  function ensureAudio() {
    if (audio) return;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    audio = new Ctx();
    master = audio.createGain();
    master.gain.value = 0.55;
    var delay = audio.createDelay();
    delay.delayTime.value = 0.045;
    var wet = audio.createGain();
    wet.gain.value = 0.18;
    var filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2200;
    master.connect(filter);
    filter.connect(audio.destination);
    master.connect(delay);
    delay.connect(wet);
    wet.connect(audio.destination);
  }

  function knock(time) {
    var dur = 0.24;
    var n = Math.floor(audio.sampleRate * dur);
    var buf = audio.createBuffer(1, n, audio.sampleRate);
    var data = buf.getChannelData(0);
    var i;
    for (i = 0; i < n; i++) {
      var e = Math.exp(-i / (audio.sampleRate * 0.012));
      data[i] = (Math.random() * 2 - 1) * e;
    }
    var src = audio.createBufferSource();
    src.buffer = buf;
    var click = audio.createBiquadFilter();
    click.type = "highpass";
    click.frequency.value = 1400;
    var clickGain = audio.createGain();
    clickGain.gain.setValueAtTime(0.42, time);
    clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.028);
    src.connect(click);
    click.connect(clickGain);
    clickGain.connect(master);

    var bodyF = 178 + Math.random() * 8;
    [bodyF, 410].forEach(function (freq, idx) {
      var bp = audio.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = freq;
      bp.Q.value = idx === 0 ? 9 : 4.5;
      var g = audio.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(idx === 0 ? 0.85 : 0.28, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, time + (idx === 0 ? 0.2 : 0.09));
      src.connect(bp);
      bp.connect(g);
      g.connect(master);
    });
    src.start(time);
    src.stop(time + dur);
  }

  function schedule() {
    if (!running || !audio) return;
    var now = audio.currentTime;
    if (nextTime < now - 0.05) nextTime = now + 0.03;
    while (nextTime < now + 0.15) {
      knock(nextTime);
      hits.push(nextTime);
      nextTime += 60 / bpm;
    }
    if (hits.length > 8) hits.splice(0, hits.length - 8);
  }

  function malletPose(age) {
    var rest = -0.22;
    var hit = 0.16;
    if (age < -0.14 || age > 0.4) return rest;
    if (age < 0) {
      var u = (age + 0.14) / 0.14;
      return rest + (hit - rest) * u;
    }
    var v = age / 0.4;
    return hit + (rest - hit) * (1 - Math.exp(-v * 7)) + Math.sin(v * Math.PI) * Math.exp(-v * 3.5) * 0.06;
  }

  var clock = new THREE.Clock();

  function frame() {
    requestAnimationFrame(frame);
    var dt = Math.min(clock.getDelta(), 0.05);
    schedule();
    var now = audio ? audio.currentTime : 0;
    var age = 2;
    var i;
    for (i = 0; i < hits.length; i++) age = Math.min(age, now - hits[i]);
    mallet.rotation.set(malletPose(age), 0.15, 0.05);
    var squash = age >= 0 && age < 0.1 ? Math.sin((age / 0.1) * Math.PI) : 0;
    var s = fishScale;
    fish.scale.set(s, s * (1 - squash * 0.04), s);
    fish.position.y = fishHome.y - squash * 0.008;
    if (smoke) {
      var attr = smoke.pos;
      for (i = 0; i < smoke.n; i++) {
        var s = smoke.seeds[i];
        s.y += dt * s.s;
        if (s.y > 1.5) s.y = 0;
        var sway = Math.sin(s.y * 4 + i) * 0.05;
        attr[i * 3] = s.x + sway;
        attr[i * 3 + 1] = 1.05 + s.y;
        attr[i * 3 + 2] = s.z;
      }
      scene.children.forEach(function (obj) {
        if (obj.isPoints) obj.geometry.attributes.position.needsUpdate = true;
      });
    }
    if (!reduced) {
      var t = clock.elapsedTime;
      camera.position.x = 0.06 + Math.sin(t * 0.17) * 0.012;
      camera.position.y = 1.32 + Math.sin(t * 0.11) * 0.008;
    }
    camera.lookAt(0, 0.78, -2.6);
    renderer.render(scene, camera);
  }

  function markPaces() {
    document.querySelectorAll(".paces button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.bpm) === bpm));
    });
  }

  function setBpm(next, fromSlider) {
    bpm = Math.max(40, Math.min(160, Math.round(next)));
    rate.value = String(bpm);
    bpmEl.textContent = text().bpm + zhCount(bpm);
    if (!fromSlider) rate.value = String(bpm);
    markPaces();
    try { sessionStorage.setItem("jingge-muyu-bpm", String(bpm)); } catch (err) {}
  }

  function start() {
    ensureAudio();
    audio.resume();
    running = true;
    nextTime = audio.currentTime + 0.06;
    goBtn.setAttribute("aria-pressed", "true");
    goBtn.textContent = text().stop;
    prompt.hidden = true;
  }

  function stop() {
    running = false;
    goBtn.setAttribute("aria-pressed", "false");
    goBtn.textContent = text().go;
    prompt.hidden = false;
  }

  goBtn.addEventListener("click", function () {
    if (running) stop();
    else start();
  });
  stage.addEventListener("pointerdown", function () {
    if (!running) start();
  });
  bar.addEventListener("pointerdown", function (event) {
    event.stopPropagation();
  });
  document.querySelectorAll(".paces button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setBpm(Number(btn.dataset.bpm));
    });
  });
  rate.addEventListener("input", function () {
    setBpm(Number(rate.value), true);
  });
  window.addEventListener("keydown", function (event) {
    if (event.code === "Space" && event.target === document.body) {
      event.preventDefault();
      if (running) stop();
      else start();
    }
  });
  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  var saved = 80;
  try { saved = Number(sessionStorage.getItem("jingge-muyu-bpm")) || 80; } catch (err) {}
  setBpm(saved);
  applyLang();
  frame();
})();
