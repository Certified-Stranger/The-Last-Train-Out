THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 1
 1 | /* The Last Train Out — Interactive Animated Short Film (~3m 30s)
 2 | * Build: 2026-12-07.1
 3 | * Designed for static GitHub Pages hosting & CTL NL72 Chromebooks.
 4 | */
 5 |
 6 | (function () {
 7 | "use strict";
 8 |
 9 | const CURRENT_BUILD = document.querySelector('meta[name="build"]')?.content || "2026-12-07.1";
 10 | const RELOAD_GUARD_KEY = "last_train_reload_guard";
 11 |
 12 | // Check published HTML for a newer build version without creating reload loops
 13 | async function checkForNewBuild(context) {
 14 | try {
 15 | const guard = sessionStorage.getItem(RELOAD_GUARD_KEY);
 16 | if (guard === CURRENT_BUILD) return false;
 17 |
 18 | const cacheBustUrl = `${window.location.pathname}?build_check=${Date.now()}`;
 19 | const response = await fetch(cacheBustUrl, {
 20 | cache: "no-store",
 21 | headers: { "Cache-Control": "no-cache" }
 22 | });
 23 | if (!response.ok) return false;
 24 |
 25 | const htmlText = await response.text();
 26 | const match = htmlText.match(/<meta\s+name=["']build["']\s+content=["']([^"']+)["']/i);
 27 | const remoteBuild = match ? match[1].trim() : null;
 28 |
 29 | if (remoteBuild && remoteBuild !== CURRENT_BUILD) {
 30 | sessionStorage.setItem(RELOAD_GUARD_KEY, remoteBuild);
 31 | const nextUrl = new URL(window.location.href);
 32 | nextUrl.searchParams.set("v", remoteBuild);
 33 | window.location.replace(nextUrl.toString());
 34 | return true;
 35 | }
 36 | } catch (err) {
 37 | // Fail silently on offline/restricted school networks so playback never breaks
 38 | console.warn(`Build check skipped (${context}):`, err);
 39 | }
 40 | return false;
 41 | }
 42 |
 43 | // Run build check on initial load
 44 | window.addEventListener("load", () => {
 45 | checkForNewBuild("page-load");
 46 | });
 47 |
 48 | // Procedural Web Audio Engine (Zero external MP3 dependencies -> no CORS or Chromebook filter
 | blocks)
 49 | class SoundEngine {
 50 | constructor() {
 51 | this.ctx = null;
 52 | this.muted = false;
 53 | this.rainNode = null;
 54 | this.rainGain = null;
 55 | this.droneOsc = null;
 56 | this.droneGain = null;
 57 | }
 58 |
 59 | init() {
 60 | if (this.ctx) {
 61 | if (this.ctx.state === "suspended") this.ctx.resume();
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 2
 62 | return;
 63 | }
 64 | const AudioCtx = window.AudioContext || window.webkitAudioContext;
 65 | if (!AudioCtx) return;
 66 | this.ctx = new AudioCtx();
 67 |
 68 | // Continuous rain noise generator
 69 | const bufferSize = this.ctx.sampleRate * 2;
 70 | const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
 71 | const output = noiseBuffer.getChannelData(0);
 72 | for (let i = 0; i < bufferSize; i++) {
 73 | output[i] = Math.random() * 2 - 1;
 74 | }
 75 |
 76 | this.rainNode = this.ctx.createBufferSource();
 77 | this.rainNode.buffer = noiseBuffer;
 78 | this.rainNode.loop = true;
 79 |
 80 | const bandpass = this.ctx.createBiquadFilter();
 81 | bandpass.type = "bandpass";
 82 | bandpass.frequency.value = 950;
 83 | bandpass.Q.value = 0.7;
 84 |
 85 | this.rainGain = this.ctx.createGain();
 86 | this.rainGain.gain.value = 0.045;
 87 |
 88 | this.rainNode.connect(bandpass);
 89 | bandpass.connect(this.rainGain);
 90 | this.rainGain.connect(this.ctx.destination);
 91 | this.rainNode.start();
 92 |
 93 | // Warm ambient pad drone
 94 | this.droneOsc = this.ctx.createOscillator();
 95 | this.droneOsc.type = "sine";
 96 | this.droneOsc.frequency.value = 110; // A2
 97 | this.droneGain = this.ctx.createGain();
 98 | this.droneGain.gain.value = 0.025;
 99 | this.droneOsc.connect(this.droneGain);
100 | this.droneGain.connect(this.ctx.destination);
101 | this.droneOsc.start();
102 | }
103 |
104 | setMood(rainLevel, freq) {
105 | if (!this.ctx || this.muted) return;
106 | const now = this.ctx.currentTime;
107 | if (this.rainGain) this.rainGain.gain.setTargetAtTime(rainLevel, now, 0.8);
108 | if (this.droneOsc) this.droneOsc.frequency.setTargetAtTime(freq, now, 1.2);
109 | }
110 |
111 | playChime(freq = 523.25, duration = 0.6, gainVal = 0.07) {
112 | if (!this.ctx || this.muted) return;
113 | const now = this.ctx.currentTime;
114 | const osc = this.ctx.createOscillator();
115 | const gain = this.ctx.createGain();
116 | osc.type = "triangle";
117 | osc.frequency.setValueAtTime(freq, now);
118 | gain.gain.setValueAtTime(gainVal, now);
119 | gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
120 | osc.connect(gain);
121 | gain.connect(this.ctx.destination);
122 | osc.start(now);
123 | osc.stop(now + duration);
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 3
124 | }
125 |
126 | playTrainHorn() {
127 | if (!this.ctx || this.muted) return;
128 | const now = this.ctx.currentTime;
129 | [185, 233].forEach((f) => {
130 | const osc = this.ctx.createOscillator();
131 | const gain = this.ctx.createGain();
132 | osc.type = "sawtooth";
133 | osc.frequency.setValueAtTime(f, now);
134 | const filter = this.ctx.createBiquadFilter();
135 | filter.type = "lowpass";
136 | filter.frequency.value = 480;
137 | gain.gain.setValueAtTime(0.001, now);
138 | gain.gain.linearRampToValueAtTime(0.035, now + 0.3);
139 | gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
140 | osc.connect(filter);
141 | filter.connect(gain);
142 | gain.connect(this.ctx.destination);
143 | osc.start(now);
144 | osc.stop(now + 1.85);
145 | });
146 | }
147 |
148 | toggleMute() {
149 | this.muted = !this.muted;
150 | if (this.ctx) {
151 | const now = this.ctx.currentTime;
152 | if (this.rainGain) this.rainGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, now, 0.1);
153 | if (this.droneGain) this.droneGain.gain.setTargetAtTime(this.muted ? 0 : 0.025, now, 0.1
 | );
154 | }
155 | return this.muted;
156 | }
157 | }
158 |
159 | const sound = new SoundEngine();
160 |
161 | // DOM References
162 | const canvas = document.getElementById("film-canvas");
163 | const ctx = canvas.getContext("2d");
164 | const startOverlay = document.getElementById("start-overlay");
165 | const choiceOverlay = document.getElementById("choice-overlay");
166 | const creditsOverlay = document.getElementById("credits-overlay");
167 | const captionLayer = document.getElementById("caption-layer");
168 | const speakerTag = document.getElementById("speaker-tag");
169 | const captionText = document.getElementById("caption-text");
170 | const sceneIndicator = document.getElementById("scene-indicator");
171 | const timerDisplay = document.getElementById("timer-display");
172 | const muteBtn = document.getElementById("mute-btn");
173 | const startBtn = document.getElementById("start-btn");
174 | const restartTopBtn = document.getElementById("restart-top-btn");
175 | const replayBtn = document.getElementById("replay-btn");
176 | const choiceLabel = document.getElementById("choice-label");
177 | const choicePrompt = document.getElementById("choice-prompt");
178 | const choiceABtn = document.getElementById("choice-a-btn");
179 | const choiceBBtn = document.getElementById("choice-b-btn");
180 | const endingBadge = document.getElementById("ending-badge");
181 | const endingTitle = document.getElementById("ending-title");
182 | const endingSummary = document.getElementById("ending-summary");
183 |
184 | // Story Timeline (~210 seconds total active animation = 3 minutes 30 seconds)
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 4
185 | // Scene 1: 0s - 45s (Opening Title & The Platform)
186 | // Scene 2: 45s - 90s (The Expected Train Arrives -> Decision 1 at 90s)
187 | // Scene 3: 90s - 140s (Branching Path: Inside Express Train vs. Closed Track 2)
188 | // Scene 4: 140s - 175s (The Signal Switch & Phone Messages -> Decision 2 at 175s)
189 | // Scene 5: 175s - 210s (Ending A: Dawn Over the Bridge vs. Ending B: Rain-Washed Street)
190 | const TOTAL_DURATION = 210;
191 |
192 | const state = {
193 | playing: false,
194 | pausedForChoice: false,
195 | finished: false,
196 | elapsed: 0,
197 | lastFrameTime: 0,
198 | choice1: null, // "board" | "stay"
199 | choice2: null, // "uncharted" | "home"
200 | decision1Triggered: false,
201 | decision2Triggered: false,
202 | hornPlayed: false,
203 | phoneBuzzed: false,
204 | raindrops: Array.from({ length: 130 }, () => ({
205 | x: Math.random() * 1280,
206 | y: Math.random() * 720,
207 | len: 12 + Math.random() * 16,
208 | speed: 520 + Math.random() * 340
209 | })),
210 | dustMotes: Array.from({ length: 35 }, () => ({
211 | x: Math.random() * 1280,
212 | y: Math.random() * 720,
213 | r: 1.5 + Math.random() * 2.2,
214 | drift: (Math.random() - 0.5) * 18
215 | }))
216 | };
217 |
218 | function formatTime(sec) {
219 | const s = Math.max(0, Math.floor(sec));
220 | const mins = String(Math.floor(s / 60)).padStart(2, "0");
221 | const rem = String(s % 60).padStart(2, "0");
222 | return `${mins}:${rem}`;
223 | }
224 |
225 | function getScriptLine(t) {
226 | // Scene 1 (0 - 45s)
227 | if (t < 7) return { speaker: "TITLE SEQUENCE", text: "Crestview Elevated Station — 6:42 PM."
 | };
228 | if (t < 19) return { speaker: "EVAN (NARRATION)", text: "Every night this week, the departur
 | e board has looked the same. Pick a track. Pick a major. Pick a ten-year plan before Friday." };
229 | if (t < 32) return { speaker: "EVAN (NARRATION)", text: "At dinner, every question from Mom
 | and Dad sounds like an exam I already failed." };
230 | if (t < 45) return { speaker: "EVAN (NARRATION)", text: "I keep holding this folded schedule
 | like it belongs to someone else." };
231 |
232 | // Scene 2 (45 - 90s)
233 | if (t < 58) return { speaker: "STATION PA", text: "Now arriving on Track 1: The Downtown Exp
 | ress. All passengers with pre-assigned passes, please step forward." };
234 | if (t < 73) return { speaker: "EVAN (NARRATION)", text: "Track 1 is bright, crowded, and pre
 | dictable. Everyone expects me to step right through those doors." };
235 | if (t < 90) return { speaker: "EVAN (NARRATION)", text: "Across the platform, Track 2 is cor
 | doned off under a single amber lamp. No timetable. No guarantees." };
236 |
237 | // Scene 3 (90 - 140s)
238 | if (t < 140) {
239 | if (state.choice1 === "board") {
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 5
240 | if (t < 107) return { speaker: "EVAN (NARRATION)", text: "I stepped onto the express tra
 | in. The doors sealed shut behind me before I could second-guess it." };
241 | if (t < 124) return { speaker: "EVAN (NARRATION)", text: "In the window reflection, I lo
 | ok calm—just like everyone wants. Inside, my chest feels tight." };
242 | return { speaker: "EVAN (NARRATION)", text: "At the mid-bridge junction, the train slows
 | beside an old manual switch tower." };
243 | } else {
244 | if (t < 107) return { speaker: "EVAN (NARRATION)", text: "I let the express doors close
 | without me. The roar of the train fades into steady rain." };
245 | if (t < 124) return { speaker: "EVAN (NARRATION)", text: "Walking past the Track 2 barri
 | er, the air feels quieter—like I can finally hear my own thoughts." };
246 | return { speaker: "EVAN (NARRATION)", text: "Near the end of the platform sits a manual
 | track switch and a waiting maintenance railcar." };
247 | }
248 | }
249 |
250 | // Scene 4 (140 - 175s)
251 | if (t < 156) return { speaker: "PHONE NOTIFICATION", text: "Mom: 'Did you catch the express?
 | Dad and I want to go over your applications tonight.'" };
252 | if (t < 175) return { speaker: "EVAN (NARRATION)", text: "The rain is slowing down. For the
 | first time tonight, the choice in front of me is actually mine." };
253 |
254 | // Scene 5 (175 - 210s)
255 | if (state.choice2 === "uncharted") {
256 | if (t < 192) return { speaker: "EVAN (NARRATION)", text: "I pulled the switch lever. The r
 | ails locked into place with a heavy, unmistakable click." };
257 | return { speaker: "EVAN (NARRATION)", text: "I don't have every mile mapped out yet—and cr
 | ossing the bridge toward dawn, I realize that's okay." };
258 | } else {
259 | if (t < 192) return { speaker: "EVAN (NARRATION)", text: "I stepped away from the tracks a
 | nd headed down the station stairs into the rain-washed street." };
260 | return { speaker: "EVAN (NARRATION)", text: "I'm going home to tell them the truth: I'll f
 | ind my direction, on my own terms." };
261 | }
262 | }
263 |
264 | // Draw Evan with consistent recognizable features across every shot:
265 | // Dark olive-gray hooded jacket open over faded navy crewneck, dark jeans,
266 | // worn white/gray sneakers, tousled dark hair, canvas messenger bag + reflective tag.
267 | function drawEvan(x, y, scale, pose = {}) {
268 | ctx.save();
269 | ctx.translate(x, y);
270 | ctx.scale(scale, scale);
271 |
272 | const breathe = Math.sin(state.elapsed * 2.4) * 1.8;
273 | const blink = Math.sin(state.elapsed * 0.9) > 0.985;
274 | const headTilt = pose.headTilt || 0;
275 | const armOut = pose.armOut || 0;
276 |
277 | // Ground shadow
278 | ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
279 | ctx.beginPath();
280 | ctx.ellipse(0, 128, 34, 8, 0, 0, Math.PI * 2);
281 | ctx.fill();
282 |
283 | // Legs (dark jeans)
284 | ctx.fillStyle = "#1d2738";
285 | ctx.beginPath();
286 | ctx.roundRect(-18, 52, 15, 68, 5);
287 | ctx.roundRect(3, 52, 15, 68, 5);
288 | ctx.fill();
289 | 
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 6
290 | // Worn white/gray sneakers
291 | ctx.fillStyle = "#cfd6df";
292 | ctx.beginPath();
293 | ctx.roundRect(-21, 116, 20, 11, 4);
294 | ctx.roundRect(2, 116, 20, 11, 4);
295 | ctx.fill();
296 | ctx.fillStyle = "#6e7a8a";
297 | ctx.fillRect(-21, 124, 20, 3);
298 | ctx.fillRect(2, 124, 20, 3);
299 |
300 | // Messenger bag strap across chest
301 | ctx.save();
302 | ctx.translate(0, breathe * 0.5);
303 |
304 | // Torso: faded navy crewneck sweatshirt underneath
305 | ctx.fillStyle = "#263954";
306 | ctx.beginPath();
307 | ctx.roundRect(-22, -16, 44, 72, 10);
308 | ctx.fill();
309 |
310 | // Dark olive-gray open hooded jacket (left & right panels)
311 | ctx.fillStyle = "#485449";
312 | ctx.beginPath();
313 | ctx.roundRect(-27, -18, 19, 76, 8);
314 | ctx.roundRect(8, -18, 19, 76, 8);
315 | ctx.fill();
316 |
317 | // Jacket hood draped behind collar
318 | ctx.fillStyle = "#3a453b";
319 | ctx.beginPath();
320 | ctx.ellipse(0, -18, 24, 10, 0, 0, Math.PI * 2);
321 | ctx.fill();
322 |
323 | // Crossbody messenger bag strap + bag hip + reflective keychain tag
324 | ctx.strokeStyle = "#6c5844";
325 | ctx.lineWidth = 6;
326 | ctx.beginPath();
327 | ctx.moveTo(-16, -15);
328 | ctx.lineTo(18, 46);
329 | ctx.stroke();
330 |
331 | ctx.fillStyle = "#5b4a3a";
332 | ctx.beginPath();
333 | ctx.roundRect(14, 34, 24, 28, 5);
334 | ctx.fill();
335 |
336 | // Signature reflective keychain tag
337 | ctx.fillStyle = "#f3a847";
338 | ctx.beginPath();
339 | ctx.roundRect(33, 44, 6, 12, 2);
340 | ctx.fill();
341 |
342 | // Arms (hands tucked in jacket pockets unless reaching)
343 | ctx.fillStyle = "#485449";
344 | ctx.beginPath();
345 | ctx.roundRect(-31, -10, 11, 52, 6);
346 | ctx.fill();
347 |
348 | if (armOut > 0) {
349 | ctx.save();
350 | ctx.translate(22, -6);
351 | ctx.rotate(-0.55 * armOut);
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 7
352 | ctx.fillRect(-5, 0, 11, 46);
353 | ctx.fillStyle = "#dfbaa0";
354 | ctx.beginPath();
355 | ctx.arc(0, 48, 5.5, 0, Math.PI * 2);
356 | ctx.fill();
357 | ctx.restore();
358 | } else {
359 | ctx.beginPath();
360 | ctx.roundRect(20, -10, 11, 52, 6);
361 | ctx.fill();
362 | }
363 |
364 | // Neck & Head
365 | ctx.save();
366 | ctx.translate(0, -24 + breathe * 0.4);
367 | ctx.rotate(headTilt);
368 |
369 | ctx.fillStyle = "#d9b196";
370 | ctx.fillRect(-6, -4, 12, 12);
371 |
372 | // Face shape (grounded natural proportions)
373 | ctx.fillStyle = "#e3bea4";
374 | ctx.beginPath();
375 | ctx.ellipse(0, -22, 17, 21, 0, 0, Math.PI * 2);
376 | ctx.fill();
377 |
378 | // Tousled dark hair damp from rain
379 | ctx.fillStyle = "#1b1e26";
380 | ctx.beginPath();
381 | ctx.arc(0, -26, 18.5, Math.PI * 0.95, Math.PI * 2.08);
382 | ctx.lineTo(16, -18);
383 | ctx.quadraticCurveTo(6, -28, -4, -23);
384 | ctx.quadraticCurveTo(-12, -28, -17, -17);
385 | ctx.closePath();
386 | ctx.fill();
387 |
388 | // Expressive eyes & brow
389 | const lookX = pose.lookX || 2;
390 | ctx.fillStyle = "#1f242d";
391 | if (blink) {
392 | ctx.fillRect(lookX - 7, -23, 5, 1.5);
393 | ctx.fillRect(lookX + 3, -23, 5, 1.5);
394 | } else {
395 | ctx.beginPath();
396 | ctx.arc(lookX - 4.5, -23, 2.1, 0, Math.PI * 2);
397 | ctx.arc(lookX + 5.5, -23, 2.1, 0, Math.PI * 2);
398 | ctx.fill();
399 | }
400 |
401 | // Slightly furrowed or steady brow
402 | ctx.strokeStyle = "#1b1e26";
403 | ctx.lineWidth = 2;
404 | ctx.beginPath();
405 | ctx.moveTo(lookX - 8, -27.5);
406 | ctx.lineTo(lookX - 1.5, pose.calm ? -27.5 : -26.2);
407 | ctx.moveTo(lookX + 2.5, pose.calm ? -27.5 : -26.2);
408 | ctx.lineTo(lookX + 9, -27.5);
409 | ctx.stroke();
410 |
411 | ctx.restore();
412 | ctx.restore();
413 | ctx.restore();
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 8
414 | }
415 |
416 | function drawRain(intensity = 1, wind = -75) {
417 | ctx.strokeStyle = "rgba(185, 212, 245, 0.34)";
418 | ctx.lineWidth = 1.3;
419 | ctx.beginPath();
420 | const count = Math.floor(state.raindrops.length * intensity);
421 | for (let i = 0; i < count; i++) {
422 | const d = state.raindrops[i];
423 | ctx.moveTo(d.x, d.y);
424 | ctx.lineTo(d.x + wind * 0.03, d.y + d.len);
425 | }
426 | ctx.stroke();
427 | }
428 |
429 | function drawStationBackdrop(warmDawn = 0) {
430 | // Dusk-to-dawn sky gradient
431 | const sky = ctx.createLinearGradient(0, 0, 0, 520);
432 | if (warmDawn > 0) {
433 | sky.addColorStop(0, "#1d2d4e");
434 | sky.addColorStop(0.55, "#596a8a");
435 | sky.addColorStop(1, "#e79b5a");
436 | } else {
437 | sky.addColorStop(0, "#0b1322");
438 | sky.addColorStop(0.6, "#16243b");
439 | sky.addColorStop(1, "#243652");
440 | }
441 | ctx.fillStyle = sky;
442 | ctx.fillRect(0, 0, 1280, 720);
443 |
444 | // Distant city skyline silhouettes with lit windows
445 | ctx.fillStyle = "#0e1726";
446 | const buildings = [
447 | [40, 290, 95, 230], [150, 240, 110, 280], [280, 310, 85, 210],
448 | [890, 260, 120, 260], [1030, 220, 105, 300], [1150, 295, 95, 225]
449 | ];
450 | buildings.forEach(([bx, by, bw, bh]) => {
451 | ctx.fillRect(bx, by, bw, bh);
452 | ctx.fillStyle = "rgba(243, 196, 112, 0.25)";
453 | for (let wy = by + 18; wy < by + bh - 30; wy += 26) {
454 | for (let wx = bx + 14; wx < bx + bw - 18; wx += 22) {
455 | if ((wx + wy) % 3 === 0) ctx.fillRect(wx, wy, 8, 12);
456 | }
457 | }
458 | ctx.fillStyle = "#0e1726";
459 | });
460 |
461 | // Elevated concrete platform & wet reflection sheen
462 | ctx.fillStyle = "#1c2534";
463 | ctx.fillRect(0, 500, 1280, 220);
464 | ctx.fillStyle = "#293549";
465 | ctx.fillRect(0, 500, 1280, 14);
466 |
467 | // Yellow safety tactile edge
468 | ctx.fillStyle = "#c98b2c";
469 | ctx.fillRect(0, 514, 1280, 6);
470 |
471 | // Station canopy pillars & warm overhead lamps
472 | [220, 640, 1060].forEach((px) => {
473 | ctx.fillStyle = "#121924";
474 | ctx.fillRect(px - 10, 120, 20, 385);
475 | 
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 9
476 | const glow = ctx.createRadialGradient(px, 165, 6, px, 165, 190);
477 | glow.addColorStop(0, "rgba(248, 192, 108, 0.38)");
478 | glow.addColorStop(1, "rgba(248, 192, 108, 0)");
479 | ctx.fillStyle = glow;
480 | ctx.beginPath();
481 | ctx.arc(px, 165, 190, 0, Math.PI * 2);
482 | ctx.fill();
483 |
484 | ctx.fillStyle = "#ffd68a";
485 | ctx.fillRect(px - 24, 156, 48, 8);
486 | });
487 |
488 | // Canopy roof
489 | ctx.fillStyle = "#0d131d";
490 | ctx.fillRect(0, 95, 1280, 34);
491 | }
492 |
493 | function renderFrame() {
494 | const t = state.elapsed;
495 | ctx.clearRect(0, 0, 1280, 720);
496 |
497 | // Camera movement (smooth zoom & pan per scene)
498 | ctx.save();
499 |
500 | if (t < 45) {
501 | // SCENE 1: Opening Title & Slow Camera Pan/Zoom onto Evan
502 | sceneIndicator.textContent = "SCENE 1 • THE PLATFORM";
503 | const p = t / 45;
504 | const zoom = 1 + p * 0.14;
505 | const panX = -40 * (1 - p);
506 | ctx.translate(640 + panX, 360);
507 | ctx.scale(zoom, zoom);
508 | ctx.translate(-640, -360);
509 |
510 | drawStationBackdrop(0);
511 |
512 | // Departure board
513 | ctx.fillStyle = "#0a0f18";
514 | ctx.fillRect(470, 185, 340, 78);
515 | ctx.strokeStyle = "#3c4d69";
516 | ctx.strokeRect(470, 185, 340, 78);
517 | ctx.fillStyle = "#f3a847";
518 | ctx.font = "bold 16px monospace";
519 | ctx.fillText("TRK 1 EXPRESS ........ ON TIME", 488, 214);
520 | ctx.fillStyle = "#8da2c0";
521 | ctx.fillText("TRK 2 ALT LINE ....... CLOSED", 488, 242);
522 |
523 | drawEvan(560, 415, 1.15, { headTilt: 0.06, lookX: -2 });
524 | drawRain(1.0);
525 |
526 | if (t < 8) {
527 | const alpha = Math.max(0, 1 - t / 8);
528 | ctx.fillStyle = `rgba(7, 11, 18, ${alpha * 0.72})`;
529 | ctx.fillRect(0, 0, 1280, 720);
530 | ctx.fillStyle = `rgba(244, 247, 252, ${alpha})`;
531 | ctx.font = "bold 52px system-ui, sans-serif";
532 | ctx.textAlign = "center";
533 | ctx.fillText("THE LAST TRAIN OUT", 640, 340);
534 | ctx.font = "18px system-ui, sans-serif";
535 | ctx.fillStyle = `rgba(243, 168, 71, ${alpha})`;
536 | ctx.fillText("A FILM ABOUT CHOOSING YOUR OWN DIRECTION", 640, 380);
537 | ctx.textAlign = "left";
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 10
538 | }
539 | } else if (t < 90) {
540 | // SCENE 2: Expected Train Arrives on Track 1
541 | sceneIndicator.textContent = "SCENE 2 • TRACK 1 ARRIVAL";
542 | const localT = t - 45;
543 | const zoom = 1.08 + Math.sin(localT * 0.05) * 0.04;
544 | ctx.translate(640, 360);
545 | ctx.scale(zoom, zoom);
546 | ctx.translate(-640, -360);
547 |
548 | drawStationBackdrop(0);
549 |
550 | // Express Train sliding in from left and stopping
551 | const trainX = localT < 14 ? -950 + (localT / 14) * 1020 : 70;
552 | ctx.fillStyle = "#d5dfec";
553 | ctx.beginPath();
554 | ctx.roundRect(trainX, 275, 860, 225, 14);
555 | ctx.fill();
556 | ctx.fillStyle = "#2d5ea8";
557 | ctx.fillRect(trainX, 395, 860, 26);
558 |
559 | // Glowing train windows & headlight
560 | ctx.fillStyle = "#fff1c9";
561 | for (let wx = trainX + 45; wx < trainX + 800; wx += 115) {
562 | ctx.beginPath();
563 | ctx.roundRect(wx, 305, 82, 65, 6);
564 | ctx.fill();
565 | }
566 | const beam = ctx.createLinearGradient(trainX + 860, 420, trainX + 1220, 470);
567 | beam.addColorStop(0, "rgba(255, 243, 196, 0.55)");
568 | beam.addColorStop(1, "rgba(255, 243, 196, 0)");
569 | ctx.fillStyle = beam;
570 | ctx.beginPath();
571 | ctx.moveTo(trainX + 860, 415);
572 | ctx.lineTo(trainX + 1240, 370);
573 | ctx.lineTo(trainX + 1240, 510);
574 | ctx.closePath();
575 | ctx.fill();
576 |
577 | // Track 2 Barrier on right
578 | ctx.fillStyle = "#b5493a";
579 | ctx.fillRect(1020, 445, 160, 14);
580 | ctx.fillStyle = "#d9e1ec";
581 | ctx.fillRect(1035, 445, 12, 60);
582 | ctx.fillRect(1155, 445, 12, 60);
583 |
584 | drawEvan(955, 418, 1.16, { lookX: localT > 28 ? 4 : -4 });
585 | drawRain(0.95);
586 | } else if (t < 140) {
587 | // SCENE 3: Branching Animation based on Choice 1
588 | const localT = t - 90;
589 | if (state.choice1 === "board") {
590 | sceneIndicator.textContent = "SCENE 3 • INSIDE THE EXPRESS";
591 | const shake = Math.sin(localT * 18) * 1.4;
592 | ctx.translate(0, shake);
593 |
594 | // Train interior framing Evan + passing city lights outside window
595 | ctx.fillStyle = "#1b2434";
596 | ctx.fillRect(0, 0, 1280, 720);
597 |
598 | // Large panoramic train window
599 | ctx.fillStyle = "#0c1422";
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 11
600 | ctx.beginPath();
601 | ctx.roundRect(140, 95, 1000, 410, 18);
602 | ctx.fill();
603 |
604 | // Moving exterior streetlights
605 | for (let i = 0; i < 8; i++) {
606 | const lx = 1140 - (((localT * 380 + i * 165) % 1060));
607 | if (lx > 150 && lx < 1120) {
608 | ctx.fillStyle = "rgba(243, 168, 71, 0.65)";
609 | ctx.beginPath();
610 | ctx.arc(lx, 260, 7, 0, Math.PI * 2);
611 | ctx.fill();
612 | }
613 | }
614 |
615 | drawEvan(640, 425, 1.45, { headTilt: 0.08, lookX: -3 });
616 | drawRain(0.6, -180);
617 | } else {
618 | sceneIndicator.textContent = "SCENE 3 • CLOSED TRACK 2";
619 | const panX = -localT * 1.5;
620 | ctx.translate(panX, 0);
621 | drawStationBackdrop(0);
622 |
623 | // Signal box & maintenance railcar on Track 2
624 | ctx.fillStyle = "#364559";
625 | ctx.fillRect(880, 360, 56, 140);
626 | ctx.fillStyle = "#f3a847";
627 | ctx.beginPath();
628 | ctx.arc(908, 382, 8, 0, Math.PI * 2);
629 | ctx.fill();
630 |
631 | // Compact maintenance railcar waiting
632 | ctx.fillStyle = "#4c6278";
633 | ctx.beginPath();
634 | ctx.roundRect(980, 325, 290, 175, 12);
635 | ctx.fill();
636 | ctx.fillStyle = "#ffe5a3";
637 | ctx.fillRect(1010, 355, 95, 58);
638 |
639 | const walkX = Math.min(820, 460 + localT * 7.5);
640 | drawEvan(walkX, 418, 1.18, { lookX: 4 });
641 | drawRain(0.75);
642 | }
643 | } else if (t < 175) {
644 | // SCENE 4: Close-up Tension & Signal Lever (Decision 2)
645 | sceneIndicator.textContent = "SCENE 4 • THE SIGNAL SWITCH";
646 | const localT = t - 140;
647 | const zoom = 1.24 + (localT / 35) * 0.14;
648 | ctx.translate(640, 360);
649 | ctx.scale(zoom, zoom);
650 | ctx.translate(-680, -370);
651 |
652 | drawStationBackdrop(0.15);
653 |
654 | // Signal switch stand
655 | ctx.fillStyle = "#2b3748";
656 | ctx.fillRect(790, 390, 26, 115);
657 | ctx.strokeStyle = "#f3a847";
658 | ctx.lineWidth = 7;
659 | ctx.beginPath();
660 | ctx.moveTo(803, 415);
661 | ctx.lineTo(838, 365);
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 12
662 | ctx.stroke();
663 |
664 | drawEvan(690, 418, 1.25, { armOut: localT > 20 ? 0.6 : 0, lookX: 4 });
665 | drawRain(0.35);
666 | } else {
667 | // SCENE 5: Two Distinct Endings (175s - 210s)
668 | const localT = t - 175;
669 | if (state.choice2 === "uncharted") {
670 | sceneIndicator.textContent = "ENDING A • THE UNCHARTED LINE";
671 | drawStationBackdrop(Math.min(1, localT / 20));
672 |
673 | // Bridge girders & railcar gliding toward dawn horizon
674 | const glideX = 320 + localT * 11;
675 | ctx.fillStyle = "#4c6278";
676 | ctx.beginPath();
677 | ctx.roundRect(glideX, 325, 320, 175, 14);
678 | ctx.fill();
679 | ctx.fillStyle = "#fff1c9";
680 | ctx.fillRect(glideX + 185, 352, 100, 62);
681 |
682 | drawEvan(glideX + 225, 412, 0.92, { calm: true, lookX: 5 });
683 | } else {
684 | sceneIndicator.textContent = "ENDING B • THE WALK HOME";
685 | drawStationBackdrop(0.45);
686 |
687 | // Illuminated station stairs leading down into calm city street
688 | ctx.fillStyle = "#28354a";
689 | for (let s = 0; s < 7; s++) {
690 | ctx.fillRect(740 + s * 28, 500 + s * 24, 240, 24);
691 | }
692 |
693 | const stepProgress = Math.min(1, localT / 28);
694 | drawEvan(700 + stepProgress * 190, 418 + stepProgress * 115, 1.15, {
695 | calm: true,
696 | lookX: 4
697 | });
698 | }
699 | }
700 |
701 | ctx.restore();
702 | }
703 |
704 | function triggerDecision1() {
705 | state.pausedForChoice = true;
706 | state.decision1Triggered = true;
707 | sound.playChime(440, 0.7);
708 | choiceLabel.textContent = "DECISION 1 OF 2";
709 | choicePrompt.textContent = "The Track 1 express doors are open. What does Evan do?";
710 | choiceABtn.textContent = "A. Board the expected express train with everyone else";
711 | choiceBBtn.textContent = "B. Let the train leave and walk toward closed Track 2";
712 | choiceOverlay.classList.remove("hidden");
713 | }
714 |
715 | function triggerDecision2() {
716 | state.pausedForChoice = true;
717 | state.decision2Triggered = true;
718 | sound.playChime(523.25, 0.7);
719 | choiceLabel.textContent = "DECISION 2 OF 2";
720 | choicePrompt.textContent = "Evan's phone buzzes from home while the alternate track switch w
 | aits.";
721 | choiceABtn.textContent = "A. Pull the signal lever and take the uncharted line";
722 | choiceBBtn.textContent = "B. Walk down the station stairs and talk to his parents honestly";
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 13
723 | choiceOverlay.classList.remove("hidden");
724 | }
725 |
726 | function finishMovie() {
727 | state.playing = false;
728 | state.finished = true;
729 | captionLayer.classList.add("hidden");
730 | sound.playChime(659.25, 1.1);
731 |
732 | if (state.choice2 === "uncharted") {
733 | endingBadge.textContent = "ENDING A OF 2";
734 | endingTitle.textContent = "The Uncharted Line";
735 | endingSummary.textContent =
736 | "Evan chose to step off the pre-assigned schedule and trust his own direction as dawn br
 | oke over the city bridge.";
737 | } else {
738 | endingBadge.textContent = "ENDING B OF 2";
739 | endingTitle.textContent = "The Walk Home";
740 | endingSummary.textContent =
741 | "Evan stepped away from the platform rush, ready to face his parents honestly and define
 | his future on his own terms.";
742 | }
743 |
744 | creditsOverlay.classList.remove("hidden");
745 | }
746 |
747 | function loop(timestamp) {
748 | if (!state.playing) return;
749 | if (!state.lastFrameTime) state.lastFrameTime = timestamp;
750 | const dt = Math.min(0.1, (timestamp - state.lastFrameTime) / 1000);
751 | state.lastFrameTime = timestamp;
752 |
753 | if (!state.pausedForChoice) {
754 | state.elapsed += dt;
755 |
756 | // Update raindrops
757 | for (let i = 0; i < state.raindrops.length; i++) {
758 | const d = state.raindrops[i];
759 | d.y += d.speed * dt;
760 | d.x -= 45 * dt;
761 | if (d.y > 720) {
762 | d.y = -15;
763 | d.x = Math.random() * 1280;
764 | }
765 | }
766 |
767 | // Timed SFX cues
768 | if (state.elapsed >= 46 && !state.hornPlayed) {
769 | state.hornPlayed = true;
770 | sound.playTrainHorn();
771 | }
772 | if (state.elapsed >= 141 && !state.phoneBuzzed) {
773 | state.phoneBuzzed = true;
774 | sound.playChime(784, 0.25, 0.05);
775 | }
776 |
777 | // Trigger Decision 1 at 90s
778 | if (state.elapsed >= 90 && !state.decision1Triggered) {
779 | state.elapsed = 90;
780 | triggerDecision1();
781 | }
782 | 
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 14
783 | // Trigger Decision 2 at 175s
784 | if (state.elapsed >= 175 && !state.decision2Triggered) {
785 | state.elapsed = 175;
786 | triggerDecision2();
787 | }
788 |
789 | // Update captions & timer
790 | const line = getScriptLine(state.elapsed);
791 | speakerTag.textContent = line.speaker;
792 | captionText.textContent = line.text;
793 | timerDisplay.textContent = `${formatTime(state.elapsed)} / 03:30`;
794 |
795 | if (state.elapsed >= TOTAL_DURATION) {
796 | renderFrame();
797 | finishMovie();
798 | return;
799 | }
800 | }
801 |
802 | renderFrame();
803 | requestAnimationFrame(loop);
804 | }
805 |
806 | async function startOrRestartMovie(isRestart = false) {
807 | const reloading = await checkForNewBuild(isRestart ? "before-restart" : "before-start");
808 | if (reloading) return;
809 |
810 | sound.init();
811 | sound.setMood(0.045, 110);
812 |
813 | state.elapsed = 0;
814 | state.lastFrameTime = 0;
815 | state.pausedForChoice = false;
816 | state.finished = false;
817 | state.choice1 = null;
818 | state.choice2 = null;
819 | state.decision1Triggered = false;
820 | state.decision2Triggered = false;
821 | state.hornPlayed = false;
822 | state.phoneBuzzed = false;
823 | state.playing = true;
824 |
825 | startOverlay.classList.add("hidden");
826 | choiceOverlay.classList.add("hidden");
827 | creditsOverlay.classList.add("hidden");
828 | captionLayer.classList.remove("hidden");
829 |
830 | requestAnimationFrame(loop);
831 | }
832 |
833 | // Event Listeners
834 | startBtn.addEventListener("click", () => startOrRestartMovie(false));
835 | restartTopBtn.addEventListener("click", () => startOrRestartMovie(true));
836 | replayBtn.addEventListener("click", () => startOrRestartMovie(true));
837 |
838 | choiceABtn.addEventListener("click", () => {
839 | sound.playChime(587.33, 0.4);
840 | if (!state.choice1) {
841 | state.choice1 = "board";
842 | sound.setMood(0.025, 130.81);
843 | } else {
844 | state.choice2 = "uncharted";
THE LAST TRAIN OUT — script.js Animation Engine, Audio & Branching Story | Page 15
845 | sound.setMood(0.01, 164.81);
846 | }
847 | choiceOverlay.classList.add("hidden");
848 | state.pausedForChoice = false;
849 | state.lastFrameTime = 0;
850 | });
851 |
852 | choiceBBtn.addEventListener("click", () => {
853 | sound.playChime(493.88, 0.4);
854 | if (!state.choice1) {
855 | state.choice1 = "stay";
856 | sound.setMood(0.04, 98.0);
857 | } else {
858 | state.choice2 = "home";
859 | sound.setMood(0.015, 146.83);
860 | }
861 | choiceOverlay.classList.add("hidden");
862 | state.pausedForChoice = false;
863 | state.lastFrameTime = 0;
864 | });
865 |
866 | muteBtn.addEventListener("click", () => {
867 | sound.init();
868 | const muted = sound.toggleMute();
869 | muteBtn.textContent = muted ? "Sound: OFF" : "Sound: ON";
870 | });
871 |
872 | // Render initial preview frame behind title overlay
873 | renderFrame();
874 | })();
