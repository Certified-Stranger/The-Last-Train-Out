/* The Last Train Out — Interactive Animated Short Film (~3m 30s)
 * Build: 2026-12-07.1
 * Designed for static GitHub Pages hosting & CTL NL72 Chromebooks.
 */

(function () {
  "use strict";

  const CURRENT_BUILD = document.querySelector('meta[name="build"]')?.content || "2026-12-07.1";
  const RELOAD_GUARD_KEY = "last_train_reload_guard";

  // Check published HTML for a newer build version without creating reload loops
  async function checkForNewBuild(context) {
    try {
      const guard = sessionStorage.getItem(RELOAD_GUARD_KEY);
      if (guard === CURRENT_BUILD) return false;

      const cacheBustUrl = `${window.location.pathname}?build_check=${Date.now()}`;
      const response = await fetch(cacheBustUrl, {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" }
      });
      if (!response.ok) return false;

      const htmlText = await response.text();
      const match = htmlText.match(/<meta\s+name=["']build["']\s+content=["']([^"']+)["']/i);
      const remoteBuild = match ? match[1].trim() : null;

      if (remoteBuild && remoteBuild !== CURRENT_BUILD) {
        sessionStorage.setItem(RELOAD_GUARD_KEY, remoteBuild);
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set("v", remoteBuild);
        window.location.replace(nextUrl.toString());
        return true;
      }
    } catch (err) {
      // Fail silently on offline/restricted school networks so playback never breaks
      console.warn(`Build check skipped (${context}):`, err);
    }
    return false;
  }

  // Run build check on initial load
  window.addEventListener("load", () => {
    checkForNewBuild("page-load");
  });

  // Procedural Web Audio Engine (Zero external MP3 dependencies -> no CORS or Chromebook filter blocks)
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.rainNode = null;
      this.rainGain = null;
      this.droneOsc = null;
      this.droneGain = null;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Continuous rain noise generator
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      this.rainNode = this.ctx.createBufferSource();
      this.rainNode.buffer = noiseBuffer;
      this.rainNode.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 950;
      bandpass.Q.value = 0.7;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.045;

      this.rainNode.connect(bandpass);
      bandpass.connect(this.rainGain);
      this.rainGain.connect(this.ctx.destination);
      this.rainNode.start();

      // Warm ambient pad drone
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = "sine";
      this.droneOsc.frequency.value = 110; // A2
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.025;
      this.droneOsc.connect(this.droneGain);
      this.droneGain.connect(this.ctx.destination);
      this.droneOsc.start();
    }

    setMood(rainLevel, freq) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(rainLevel, now, 0.8);
      if (this.droneOsc) this.droneOsc.frequency.setTargetAtTime(freq, now, 1.2);
    }

    playChime(freq = 523.25, duration = 0.6, gainVal = 0.07) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playTrainHorn() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      [185, 233].forEach((f) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f, now);
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 480;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.035, now + 0.3);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 1.85);
      });
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.ctx) {
        const now = this.ctx.currentTime;
        if (this.rainGain) this.rainGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, now, 0.1);
        if (this.droneGain) this.droneGain.gain.setTargetAtTime(this.muted ? 0 : 0.025, now, 0.1);
      }
      return this.muted;
    }
  }

  const sound = new SoundEngine();

  // DOM References
  const canvas = document.getElementById("film-canvas");
  const ctx = canvas.getContext("2d");
  const startOverlay = document.getElementById("start-overlay");
  const choiceOverlay = document.getElementById("choice-overlay");
  const creditsOverlay = document.getElementById("credits-overlay");
  const captionLayer = document.getElementById("caption-layer");
  const speakerTag = document.getElementById("speaker-tag");
  const captionText = document.getElementById("caption-text");
  const sceneIndicator = document.getElementById("scene-indicator");
  const timerDisplay = document.getElementById("timer-display");
  const muteBtn = document.getElementById("mute-btn");
  const startBtn = document.getElementById("start-btn");
  const restartTopBtn = document.getElementById("restart-top-btn");
  const replayBtn = document.getElementById("replay-btn");
  const choiceLabel = document.getElementById("choice-label");
  const choicePrompt = document.getElementById("choice-prompt");
  const choiceABtn = document.getElementById("choice-a-btn");
  const choiceBBtn = document.getElementById("choice-b-btn");
  const endingBadge = document.getElementById("ending-badge");
  const endingTitle = document.getElementById("ending-title");
  const endingSummary = document.getElementById("ending-summary");

  // Story Timeline (~210 seconds total active animation = 3 minutes 30 seconds)
  // Scene 1: 0s - 45s   (Opening Title & The Platform)
  // Scene 2: 45s - 90s  (The Expected Train Arrives -> Decision 1 at 90s)
  // Scene 3: 90s - 140s (Branching Path: Inside Express Train vs. Closed Track 2)
  // Scene 4: 140s - 175s (The Signal Switch & Phone Messages -> Decision 2 at 175s)
  // Scene 5: 175s - 210s (Ending A: Dawn Over the Bridge vs. Ending B: Rain-Washed Street)
  const TOTAL_DURATION = 210;

  const state = {
    playing: false,
    pausedForChoice: false,
    finished: false,
    elapsed: 0,
    lastFrameTime: 0,
    choice1: null, // "board" | "stay"
    choice2: null, // "uncharted" | "home"
    decision1Triggered: false,
    decision2Triggered: false,
    hornPlayed: false,
    phoneBuzzed: false,
    raindrops: Array.from({ length: 130 }, () => ({
      x: Math.random() * 1280,
      y: Math.random() * 720,
      len: 12 + Math.random() * 16,
      speed: 520 + Math.random() * 340
    })),
    dustMotes: Array.from({ length: 35 }, () => ({
      x: Math.random() * 1280,
      y: Math.random() * 720,
      r: 1.5 + Math.random() * 2.2,
      drift: (Math.random() - 0.5) * 18
    }))
  };

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mins = String(Math.floor(s / 60)).padStart(2, "0");
    const rem = String(s % 60).padStart(2, "0");
    return `${mins}:${rem}`;
  }

  function getScriptLine(t) {
    // Scene 1 (0 - 45s)
    if (t < 7) return { speaker: "TITLE SEQUENCE", text: "Crestview Elevated Station — 6:42 PM." };
    if (t < 19) return { speaker: "EVAN (NARRATION)", text: "Every night this week, the departure board has looked the same. Pick a track. Pick a major. Pick a ten-year plan before Friday." };
    if (t < 32) return { speaker: "EVAN (NARRATION)", text: "At dinner, every question from Mom and Dad sounds like an exam I already failed." };
    if (t < 45) return { speaker: "EVAN (NARRATION)", text: "I keep holding this folded schedule like it belongs to someone else." };

    // Scene 2 (45 - 90s)
    if (t < 58) return { speaker: "STATION PA", text: "Now arriving on Track 1: The Downtown Express. All passengers with pre-assigned passes, please step forward." };
    if (t < 73) return { speaker: "EVAN (NARRATION)", text: "Track 1 is bright, crowded, and predictable. Everyone expects me to step right through those doors." };
    if (t < 90) return { speaker: "EVAN (NARRATION)", text: "Across the platform, Track 2 is cordoned off under a single amber lamp. No timetable. No guarantees." };

    // Scene 3 (90 - 140s)
    if (t < 140) {
      if (state.choice1 === "board") {
        if (t < 107) return { speaker: "EVAN (NARRATION)", text: "I stepped onto the express train. The doors sealed shut behind me before I could second-guess it." };
        if (t < 124) return { speaker: "EVAN (NARRATION)", text: "In the window reflection, I look calm—just like everyone wants. Inside, my chest feels tight." };
        return { speaker: "EVAN (NARRATION)", text: "At the mid-bridge junction, the train slows beside an old manual switch tower." };
      } else {
        if (t < 107) return { speaker: "EVAN (NARRATION)", text: "I let the express doors close without me. The roar of the train fades into steady rain." };
        if (t < 124) return { speaker: "EVAN (NARRATION)", text: "Walking past the Track 2 barrier, the air feels quieter—like I can finally hear my own thoughts." };
        return { speaker: "EVAN (NARRATION)", text: "Near the end of the platform sits a manual track switch and a waiting maintenance railcar." };
      }
    }

    // Scene 4 (140 - 175s)
    if (t < 156) return { speaker: "PHONE NOTIFICATION", text: "Mom: 'Did you catch the express? Dad and I want to go over your applications tonight.'" };
    if (t < 175) return { speaker: "EVAN (NARRATION)", text: "The rain is slowing down. For the first time tonight, the choice in front of me is actually mine." };

    // Scene 5 (175 - 210s)
    if (state.choice2 === "uncharted") {
      if (t < 192) return { speaker: "EVAN (NARRATION)", text: "I pulled the switch lever. The rails locked into place with a heavy, unmistakable click." };
      return { speaker: "EVAN (NARRATION)", text: "I don't have every mile mapped out yet—and crossing the bridge toward dawn, I realize that's okay." };
    } else {
      if (t < 192) return { speaker: "EVAN (NARRATION)", text: "I stepped away from the tracks and headed down the station stairs into the rain-washed street." };
      return { speaker: "EVAN (NARRATION)", text: "I'm going home to tell them the truth: I'll find my direction, on my own terms." };
    }
  }

  // Draw Evan with consistent recognizable features across every shot:
  // Dark olive-gray hooded jacket open over faded navy crewneck, dark jeans,
  // worn white/gray sneakers, tousled dark hair, canvas messenger bag + reflective tag.
  function drawEvan(x, y, scale, pose = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const breathe = Math.sin(state.elapsed * 2.4) * 1.8;
    const blink = Math.sin(state.elapsed * 0.9) > 0.985;
    const headTilt = pose.headTilt || 0;
    const armOut = pose.armOut || 0;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, 128, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs (dark jeans)
    ctx.fillStyle = "#1d2738";
    ctx.beginPath();
    ctx.roundRect(-18, 52, 15, 68, 5);
    ctx.roundRect(3, 52, 15, 68, 5);
    ctx.fill();

    // Worn white/gray sneakers
    ctx.fillStyle = "#cfd6df";
    ctx.beginPath();
    ctx.roundRect(-21, 116, 20, 11, 4);
    ctx.roundRect(2, 116, 20, 11, 4);
    ctx.fill();
    ctx.fillStyle = "#6e7a8a";
    ctx.fillRect(-21, 124, 20, 3);
    ctx.fillRect(2, 124, 20, 3);

    // Messenger bag strap across chest
    ctx.save();
    ctx.translate(0, breathe * 0.5);

    // Torso: faded navy crewneck sweatshirt underneath
    ctx.fillStyle = "#263954";
    ctx.beginPath();
    ctx.roundRect(-22, -16, 44, 72, 10);
    ctx.fill();

    // Dark olive-gray open hooded jacket (left & right panels)
    ctx.fillStyle = "#485449";
    ctx.beginPath();
    ctx.roundRect(-27, -18, 19, 76, 8);
    ctx.roundRect(8, -18, 19, 76, 8);
    ctx.fill();

    // Jacket hood draped behind collar
    ctx.fillStyle = "#3a453b";
    ctx.beginPath();
    ctx.ellipse(0, -18, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crossbody messenger bag strap + bag hip + reflective keychain tag
    ctx.strokeStyle = "#6c5844";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-16, -15);
    ctx.lineTo(18, 46);
    ctx.stroke();

    ctx.fillStyle = "#5b4a3a";
    ctx.beginPath();
    ctx.roundRect(14, 34, 24, 28, 5);
    ctx.fill();

    // Signature reflective keychain tag
    ctx.fillStyle = "#f3a847";
    ctx.beginPath();
    ctx.roundRect(33, 44, 6, 12, 2);
    ctx.fill();

    // Arms (hands tucked in jacket pockets unless reaching)
    ctx.fillStyle = "#485449";
    ctx.beginPath();
    ctx.roundRect(-31, -10, 11, 52, 6);
    ctx.fill();

    if (armOut > 0) {
      ctx.save();
      ctx.translate(22, -6);
      ctx.rotate(-0.55 * armOut);
      ctx.fillRect(-5, 0, 11, 46);
      ctx.fillStyle = "#dfbaa0";
      ctx.beginPath();
      ctx.arc(0, 48, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.roundRect(20, -10, 11, 52, 6);
      ctx.fill();
    }

    // Neck & Head
    ctx.save();
    ctx.translate(0, -24 + breathe * 0.4);
    ctx.rotate(headTilt);

    ctx.fillStyle = "#d9b196";
    ctx.fillRect(-6, -4, 12, 12);

    // Face shape (grounded natural proportions)
    ctx.fillStyle = "#e3bea4";
    ctx.beginPath();
    ctx.ellipse(0, -22, 17, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tousled dark hair damp from rain
    ctx.fillStyle = "#1b1e26";
    ctx.beginPath();
    ctx.arc(0, -26, 18.5, Math.PI * 0.95, Math.PI * 2.08);
    ctx.lineTo(16, -18);
    ctx.quadraticCurveTo(6, -28, -4, -23);
    ctx.quadraticCurveTo(-12, -28, -17, -17);
    ctx.closePath();
    ctx.fill();

    // Expressive eyes & brow
    const lookX = pose.lookX || 2;
    ctx.fillStyle = "#1f242d";
    if (blink) {
      ctx.fillRect(lookX - 7, -23, 5, 1.5);
      ctx.fillRect(lookX + 3, -23, 5, 1.5);
    } else {
      ctx.beginPath();
      ctx.arc(lookX - 4.5, -23, 2.1, 0, Math.PI * 2);
      ctx.arc(lookX + 5.5, -23, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slightly furrowed or steady brow
    ctx.strokeStyle = "#1b1e26";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lookX - 8, -27.5);
    ctx.lineTo(lookX - 1.5, pose.calm ? -27.5 : -26.2);
    ctx.moveTo(lookX + 2.5, pose.calm ? -27.5 : -26.2);
    ctx.lineTo(lookX + 9, -27.5);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    ctx.restore();
  }

  function drawRain(intensity = 1, wind = -75) {
    ctx.strokeStyle = "rgba(185, 212, 245, 0.34)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const count = Math.floor(state.raindrops.length * intensity);
    for (let i = 0; i < count; i++) {
      const d = state.raindrops[i];
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + wind * 0.03, d.y + d.len);
    }
    ctx.stroke();
  }

  function drawStationBackdrop(warmDawn = 0) {
    // Dusk-to-dawn sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 520);
    if (warmDawn > 0) {
      sky.addColorStop(0, "#1d2d4e");
      sky.addColorStop(0.55, "#596a8a");
      sky.addColorStop(1, "#e79b5a");
    } else {
      sky.addColorStop(0, "#0b1322");
      sky.addColorStop(0.6, "#16243b");
      sky.addColorStop(1, "#243652");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1280, 720);

    // Distant city skyline silhouettes with lit windows
    ctx.fillStyle = "#0e1726";
    const buildings = [
      [40, 290, 95, 230], [150, 240, 110, 280], [280, 310, 85, 210],
      [890, 260, 120, 260], [1030, 220, 105, 300], [1150, 295, 95, 225]
    ];
    buildings.forEach(([bx, by, bw, bh]) => {
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = "rgba(243, 196, 112, 0.25)";
      for (let wy = by + 18; wy < by + bh - 30; wy += 26) {
        for (let wx = bx + 14; wx < bx + bw - 18; wx += 22) {
          if ((wx + wy) % 3 === 0) ctx.fillRect(wx, wy, 8, 12);
        }
      }
      ctx.fillStyle = "#0e1726";
    });

    // Elevated concrete platform & wet reflection sheen
    ctx.fillStyle = "#1c2534";
    ctx.fillRect(0, 500, 1280, 220);
    ctx.fillStyle = "#293549";
    ctx.fillRect(0, 500, 1280, 14);

    // Yellow safety tactile edge
    ctx.fillStyle = "#c98b2c";
    ctx.fillRect(0, 514, 1280, 6);

    // Station canopy pillars & warm overhead lamps
    [220, 640, 1060].forEach((px) => {
      ctx.fillStyle = "#121924";
      ctx.fillRect(px - 10, 120, 20, 385);

      const glow = ctx.createRadialGradient(px, 165, 6, px, 165, 190);
      glow.addColorStop(0, "rgba(248, 192, 108, 0.38)");
      glow.addColorStop(1, "rgba(248, 192, 108, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, 165, 190, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffd68a";
      ctx.fillRect(px - 24, 156, 48, 8);
    });

    // Canopy roof
    ctx.fillStyle = "#0d131d";
    ctx.fillRect(0, 95, 1280, 34);
  }

  function renderFrame() {
    const t = state.elapsed;
    ctx.clearRect(0, 0, 1280, 720);

    // Camera movement (smooth zoom & pan per scene)
    ctx.save();

    if (t < 45) {
      // SCENE 1: Opening Title & Slow Camera Pan/Zoom onto Evan
      sceneIndicator.textContent = "SCENE 1 • THE PLATFORM";
      const p = t / 45;
      const zoom = 1 + p * 0.14;
      const panX = -40 * (1 - p);
      ctx.translate(640 + panX, 360);
      ctx.scale(zoom, zoom);
      ctx.translate(-640, -360);

      drawStationBackdrop(0);

      // Departure board
      ctx.fillStyle = "#0a0f18";
      ctx.fillRect(470, 185, 340, 78);
      ctx.strokeStyle = "#3c4d69";
      ctx.strokeRect(470, 185, 340, 78);
      ctx.fillStyle = "#f3a847";
      ctx.font = "bold 16px monospace";
      ctx.fillText("TRK 1  EXPRESS ........ ON TIME", 488, 214);
      ctx.fillStyle = "#8da2c0";
      ctx.fillText("TRK 2  ALT LINE ....... CLOSED", 488, 242);

      drawEvan(560, 415, 1.15, { headTilt: 0.06, lookX: -2 });
      drawRain(1.0);

      if (t < 8) {
        const alpha = Math.max(0, 1 - t / 8);
        ctx.fillStyle = `rgba(7, 11, 18, ${alpha * 0.72})`;
        ctx.fillRect(0, 0, 1280, 720);
        ctx.fillStyle = `rgba(244, 247, 252, ${alpha})`;
        ctx.font = "bold 52px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("THE LAST TRAIN OUT", 640, 340);
        ctx.font = "18px system-ui, sans-serif";
        ctx.fillStyle = `rgba(243, 168, 71, ${alpha})`;
        ctx.fillText("A FILM ABOUT CHOOSING YOUR OWN DIRECTION", 640, 380);
        ctx.textAlign = "left";
      }
    } else if (t < 90) {
      // SCENE 2: Expected Train Arrives on Track 1
      sceneIndicator.textContent = "SCENE 2 • TRACK 1 ARRIVAL";
      const localT = t - 45;
      const zoom = 1.08 + Math.sin(localT * 0.05) * 0.04;
      ctx.translate(640, 360);
      ctx.scale(zoom, zoom);
      ctx.translate(-640, -360);

      drawStationBackdrop(0);

      // Express Train sliding in from left and stopping
      const trainX = localT < 14 ? -950 + (localT / 14) * 1020 : 70;
      ctx.fillStyle = "#d5dfec";
      ctx.beginPath();
      ctx.roundRect(trainX, 275, 860, 225, 14);
      ctx.fill();
      ctx.fillStyle = "#2d5ea8";
      ctx.fillRect(trainX, 395, 860, 26);

      // Glowing train windows & headlight
      ctx.fillStyle = "#fff1c9";
      for (let wx = trainX + 45; wx < trainX + 800; wx += 115) {
        ctx.beginPath();
        ctx.roundRect(wx, 305, 82, 65, 6);
        ctx.fill();
      }
      const beam = ctx.createLinearGradient(trainX + 860, 420, trainX + 1220, 470);
      beam.addColorStop(0, "rgba(255, 243, 196, 0.55)");
      beam.addColorStop(1, "rgba(255, 243, 196, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(trainX + 860, 415);
      ctx.lineTo(trainX + 1240, 370);
      ctx.lineTo(trainX + 1240, 510);
      ctx.closePath();
      ctx.fill();

      // Track 2 Barrier on right
      ctx.fillStyle = "#b5493a";
      ctx.fillRect(1020, 445, 160, 14);
      ctx.fillStyle = "#d9e1ec";
      ctx.fillRect(1035, 445, 12, 60);
      ctx.fillRect(1155, 445, 12, 60);

      drawEvan(955, 418, 1.16, { lookX: localT > 28 ? 4 : -4 });
      drawRain(0.95);
    } else if (t < 140) {
      // SCENE 3: Branching Animation based on Choice 1
      const localT = t - 90;
      if (state.choice1 === "board") {
        sceneIndicator.textContent = "SCENE 3 • INSIDE THE EXPRESS";
        const shake = Math.sin(localT * 18) * 1.4;
        ctx.translate(0, shake);

        // Train interior framing Evan + passing city lights outside window
        ctx.fillStyle = "#1b2434";
        ctx.fillRect(0, 0, 1280, 720);

        // Large panoramic train window
        ctx.fillStyle = "#0c1422";
        ctx.beginPath();
        ctx.roundRect(140, 95, 1000, 410, 18);
        ctx.fill();

        // Moving exterior streetlights
        for (let i = 0; i < 8; i++) {
          const lx = 1140 - (((localT * 380 + i * 165) % 1060));
          if (lx > 150 && lx < 1120) {
            ctx.fillStyle = "rgba(243, 168, 71, 0.65)";
            ctx.beginPath();
            ctx.arc(lx, 260, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        drawEvan(640, 425, 1.45, { headTilt: 0.08, lookX: -3 });
        drawRain(0.6, -180);
      } else {
        sceneIndicator.textContent = "SCENE 3 • CLOSED TRACK 2";
        const panX = -localT * 1.5;
        ctx.translate(panX, 0);
        drawStationBackdrop(0);

        // Signal box & maintenance railcar on Track 2
        ctx.fillStyle = "#364559";
        ctx.fillRect(880, 360, 56, 140);
        ctx.fillStyle = "#f3a847";
        ctx.beginPath();
        ctx.arc(908, 382, 8, 0, Math.PI * 2);
        ctx.fill();

        // Compact maintenance railcar waiting
        ctx.fillStyle = "#4c6278";
        ctx.beginPath();
        ctx.roundRect(980, 325, 290, 175, 12);
        ctx.fill();
        ctx.fillStyle = "#ffe5a3";
        ctx.fillRect(1010, 355, 95, 58);

        const walkX = Math.min(820, 460 + localT * 7.5);
        drawEvan(walkX, 418, 1.18, { lookX: 4 });
        drawRain(0.75);
      }
    } else if (t < 175) {
      // SCENE 4: Close-up Tension & Signal Lever (Decision 2)
      sceneIndicator.textContent = "SCENE 4 • THE SIGNAL SWITCH";
      const localT = t - 140;
      const zoom = 1.24 + (localT / 35) * 0.14;
      ctx.translate(640, 360);
      ctx.scale(zoom, zoom);
      ctx.translate(-680, -370);

      drawStationBackdrop(0.15);

      // Signal switch stand
      ctx.fillStyle = "#2b3748";
      ctx.fillRect(790, 390, 26, 115);
      ctx.strokeStyle = "#f3a847";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(803, 415);
      ctx.lineTo(838, 365);
      ctx.stroke();

      drawEvan(690, 418, 1.25, { armOut: localT > 20 ? 0.6 : 0, lookX: 4 });
      drawRain(0.35);
    } else {
      // SCENE 5: Two Distinct Endings (175s - 210s)
      const localT = t - 175;
      if (state.choice2 === "uncharted") {
        sceneIndicator.textContent = "ENDING A • THE UNCHARTED LINE";
        drawStationBackdrop(Math.min(1, localT / 20));

        // Bridge girders & railcar gliding toward dawn horizon
        const glideX = 320 + localT * 11;
        ctx.fillStyle = "#4c6278";
        ctx.beginPath();
        ctx.roundRect(glideX, 325, 320, 175, 14);
        ctx.fill();
        ctx.fillStyle = "#fff1c9";
        ctx.fillRect(glideX + 185, 352, 100, 62);

        drawEvan(glideX + 225, 412, 0.92, { calm: true, lookX: 5 });
      } else {
        sceneIndicator.textContent = "ENDING B • THE WALK HOME";
        drawStationBackdrop(0.45);

        // Illuminated station stairs leading down into calm city street
        ctx.fillStyle = "#28354a";
        for (let s = 0; s < 7; s++) {
          ctx.fillRect(740 + s * 28, 500 + s * 24, 240, 24);
        }

        const stepProgress = Math.min(1, localT / 28);
        drawEvan(700 + stepProgress * 190, 418 + stepProgress * 115, 1.15, {
          calm: true,
          lookX: 4
        });
      }
    }

    ctx.restore();
  }

  function triggerDecision1() {
    state.pausedForChoice = true;
    state.decision1Triggered = true;
    sound.playChime(440, 0.7);
    choiceLabel.textContent = "DECISION 1 OF 2";
    choicePrompt.textContent = "The Track 1 express doors are open. What does Evan do?";
    choiceABtn.textContent = "A. Board the expected express train with everyone else";
    choiceBBtn.textContent = "B. Let the train leave and walk toward closed Track 2";
    choiceOverlay.classList.remove("hidden");
  }

  function triggerDecision2() {
    state.pausedForChoice = true;
    state.decision2Triggered = true;
    sound.playChime(523.25, 0.7);
    choiceLabel.textContent = "DECISION 2 OF 2";
    choicePrompt.textContent = "Evan's phone buzzes from home while the alternate track switch waits.";
    choiceABtn.textContent = "A. Pull the signal lever and take the uncharted line";
    choiceBBtn.textContent = "B. Walk down the station stairs and talk to his parents honestly";
    choiceOverlay.classList.remove("hidden");
  }

  function finishMovie() {
    state.playing = false;
    state.finished = true;
    captionLayer.classList.add("hidden");
    sound.playChime(659.25, 1.1);

    if (state.choice2 === "uncharted") {
      endingBadge.textContent = "ENDING A OF 2";
      endingTitle.textContent = "The Uncharted Line";
      endingSummary.textContent =
        "Evan chose to step off the pre-assigned schedule and trust his own direction as dawn broke over the city bridge.";
    } else {
      endingBadge.textContent = "ENDING B OF 2";
      endingTitle.textContent = "The Walk Home";
      endingSummary.textContent =
        "Evan stepped away from the platform rush, ready to face his parents honestly and define his future on his own terms.";
    }

    creditsOverlay.classList.remove("hidden");
  }

  function loop(timestamp) {
    if (!state.playing) return;
    if (!state.lastFrameTime) state.lastFrameTime = timestamp;
    const dt = Math.min(0.1, (timestamp - state.lastFrameTime) / 1000);
    state.lastFrameTime = timestamp;

    if (!state.pausedForChoice) {
      state.elapsed += dt;

      // Update raindrops
      for (let i = 0; i < state.raindrops.length; i++) {
        const d = state.raindrops[i];
        d.y += d.speed * dt;
        d.x -= 45 * dt;
        if (d.y > 720) {
          d.y = -15;
          d.x = Math.random() * 1280;
        }
      }

      // Timed SFX cues
      if (state.elapsed >= 46 && !state.hornPlayed) {
        state.hornPlayed = true;
        sound.playTrainHorn();
      }
      if (state.elapsed >= 141 && !state.phoneBuzzed) {
        state.phoneBuzzed = true;
        sound.playChime(784, 0.25, 0.05);
      }

      // Trigger Decision 1 at 90s
      if (state.elapsed >= 90 && !state.decision1Triggered) {
        state.elapsed = 90;
        triggerDecision1();
      }

      // Trigger Decision 2 at 175s
      if (state.elapsed >= 175 && !state.decision2Triggered) {
        state.elapsed = 175;
        triggerDecision2();
      }

      // Update captions & timer
      const line = getScriptLine(state.elapsed);
      speakerTag.textContent = line.speaker;
      captionText.textContent = line.text;
      timerDisplay.textContent = `${formatTime(state.elapsed)} / 03:30`;

      if (state.elapsed >= TOTAL_DURATION) {
        renderFrame();
        finishMovie();
        return;
      }
    }

    renderFrame();
    requestAnimationFrame(loop);
  }

  async function startOrRestartMovie(isRestart = false) {
    const reloading = await checkForNewBuild(isRestart ? "before-restart" : "before-start");
    if (reloading) return;

    sound.init();
    sound.setMood(0.045, 110);

    state.elapsed = 0;
    state.lastFrameTime = 0;
    state.pausedForChoice = false;
    state.finished = false;
    state.choice1 = null;
    state.choice2 = null;
    state.decision1Triggered = false;
    state.decision2Triggered = false;
    state.hornPlayed = false;
    state.phoneBuzzed = false;
    state.playing = true;

    startOverlay.classList.add("hidden");
    choiceOverlay.classList.add("hidden");
    creditsOverlay.classList.add("hidden");
    captionLayer.classList.remove("hidden");

    requestAnimationFrame(loop);
  }

  // Event Listeners
  startBtn.addEventListener("click", () => startOrRestartMovie(false));
  restartTopBtn.addEventListener("click", () => startOrRestartMovie(true));
  replayBtn.addEventListener("click", () => startOrRestartMovie(true));

  choiceABtn.addEventListener("click", () => {
    sound.playChime(587.33, 0.4);
    if (!state.choice1) {
      state.choice1 = "board";
      sound.setMood(0.025, 130.81);
    } else {
      state.choice2 = "uncharted";
      sound.setMood(0.01, 164.81);
    }
    choiceOverlay.classList.add("hidden");
    state.pausedForChoice = false;
    state.lastFrameTime = 0;
  });

  choiceBBtn.addEventListener("click", () => {
    sound.playChime(493.88, 0.4);
    if (!state.choice1) {
      state.choice1 = "stay";
      sound.setMood(0.04, 98.0);
    } else {
      state.choice2 = "home";
      sound.setMood(0.015, 146.83);
    }
    choiceOverlay.classList.add("hidden");
    state.pausedForChoice = false;
    state.lastFrameTime = 0;
  });

  muteBtn.addEventListener("click", () => {
    sound.init();
    const muted = sound.toggleMute();
    muteBtn.textContent = muted ? "Sound: OFF" : "Sound: ON";
  });

  // Render initial preview frame behind title overlay
  renderFrame();
})();
