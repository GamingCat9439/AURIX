import { Gesture, classify } from "./gesture.mjs";
export const api = async (type, data = null) => {
  const r = await window.aurix.invoke(type, data);
  if (r.error) throw Error(r.error);
  return r.value;
};
const sensor = (value) => api("sensor", value);
export const meter = { level: 0 };
let context,
  mic,
  cam,
  recorder,
  audio,
  epoch = 0,
  speechId = 0,
  speaking = false,
  finishAudio,
  camId = 0,
  landmarker,
  interval,
  tracker;
export const video = document.createElement("video");
video.muted = true;
export const preview = document.createElement("canvas");
preview.width = 640;
preview.height = 480;
export function stopVoice() {
  speechId++;
  if (speaking) sensor(mic ? "Listening" : "Idle");
  speaking = false;
  finishAudio?.();
  finishAudio = null;
  audio?.close();
  audio = null;
  meter.level = 0;
}
export function stopMic() {
  epoch++;
  mic?.getTracks().forEach((t) => t.stop());
  mic = null;
  recorder?.disconnect();
  recorder = null;
  context?.close();
  context = null;
  meter.level = 0;
  api("release", "microphone");
  sensor("Idle");
}
export function stopCamera() {
  camId++;
  clearInterval(interval);
  cam?.getTracks().forEach((t) => t.stop());
  cam = null;
  video.srcObject = null;
  tracker?.reset();
  landmarker?.close();
  landmarker = null;
  preview.getContext("2d").clearRect(0, 0, 640, 480);
  api("release", "camera");
}
export function stopAll() {
  stopMic();
  stopCamera();
  stopVoice();
}
export async function speak(text) {
  stopVoice();
  const id = speechId;
  speaking = true;
  await sensor("Speaking");
  try {
    const b = await api("speak", text.slice(0, 1000));
    if (id !== speechId) return;
    const ctx = (audio = new AudioContext()),
      node = ctx.createBufferSource(),
      analyser = ctx.createAnalyser();
    node.buffer = await ctx.decodeAudioData(
      Uint8Array.from(atob(b), (x) => x.charCodeAt(0)).buffer,
    );
    if (id !== speechId) return;
    node.connect(analyser).connect(ctx.destination);
    node.start();
    const bins = new Uint8Array(128);
    function step() {
      if (id !== speechId) return;
      analyser.getByteFrequencyData(bins);
      meter.level = Math.max(...bins) / 255;
      requestAnimationFrame(step);
    }
    step();
    await new Promise((resolve) => {
      finishAudio = resolve;
      node.onended = resolve;
    });
  } finally {
    if (id === speechId) {
      stopVoice();
    }
  }
}
export async function listen(get, mode, onText, fail) {
  if (mic) {
    stopMic();
    return;
  }
  stopVoice();
  const id = ++epoch,
    c = get().c;
  try {
    await api("permit", "microphone");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: c.mic ? { exact: c.mic } : undefined,
        echoCancellation: true,
        noiseSuppression: true,
        channelCount: 1,
      },
    });
    if (id !== epoch) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    mic = stream;
    mic.getAudioTracks()[0].onended = stopMic;
    const ctx = (context = new AudioContext({ sampleRate: 16000 }));
    await ctx.audioWorklet.addModule("./pcm.js");
    if (id !== epoch) return;
    recorder = new AudioWorkletNode(ctx, "pcm");
    ctx
      .createMediaStreamSource(stream)
      .connect(recorder)
      .connect(ctx.destination);
    let pending = false,
      frames = [],
      silent = 0,
      voice = false,
      until = 0,
      start = Date.now();
    const idle = () =>
      sensor(mode === "wake" && Date.now() > until ? "Wake word" : "Listening");
    idle();
    recorder.port.onmessage = async ({ data }) => {
      if (
        id !== epoch ||
        pending ||
        audio ||
        get().busy ||
        get().sensor === "Speaking"
      )
        return;
      let rms = Math.sqrt(data.reduce((s, n) => s + n * n, 0) / data.length);
      meter.level = Math.min(1, rms * 10);
      frames.push(data);
      if (rms > c.threshold / 1000) {
        voice = true;
        silent = 0;
      } else silent++;
      if (!voice) {
        if (frames.length > 4) frames.shift();
        if (mode === "once" && Date.now() - start > 10000) {
          stopMic();
          fail("No speech detected. Check the input and threshold.");
        }
        return;
      }
      if (silent < 12 && frames.length < 310) return;
      pending = true;
      meter.level = 0;
      await sensor("Transcribing");
      const pcm = new Int16Array(frames.length * 1024);
      frames.forEach((a, i) =>
        pcm.set(
          a.map((n) => Math.max(-32768, Math.min(32767, n * 32767))),
          i * 1024,
        ),
      );
      frames = [];
      silent = 0;
      voice = false;
      try {
        let text = (await api("listen", new Uint8Array(pcm.buffer))).trim();
        if (id !== epoch) return;
        if (mode === "once") stopMic();
        if (!text) {
          if (mode === "once") fail("No match. Try a shorter command.");
          return;
        }
        if (mode === "wake" && Date.now() > until) {
          if (!text.toLowerCase().startsWith(c.wake.toLowerCase())) return;
          text = text.slice(c.wake.length).replace(/^[\s,.!:]+/, "");
        }
        until = Date.now() + c.conversation * 1000;
        if (text) await onText(text);
        until = Date.now() + c.conversation * 1000;
      } catch (e) {
        if (id === epoch) stopMic();
        fail(e.message);
      } finally {
        pending = false;
        if (id === epoch) idle();
      }
    };
  } catch (e) {
    if (id === epoch) stopMic();
    throw e;
  }
}
export async function camera(get, report, fail, track = true) {
  stopCamera();
  const id = ++camId,
    c = get().c;
  try {
    await api("permit", "camera");
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        deviceId: c.camera ? { exact: c.camera } : undefined,
        width: 640,
        height: 480,
        frameRate: { ideal: c.fps, max: 30 },
      },
    });
    if (id !== camId) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    cam = stream;
    video.srcObject = cam;
    cam.getVideoTracks()[0].onended = stopCamera;
    await video.play();
    if (!track) return;
    const { HandLandmarker, FilesetResolver, DrawingUtils } =
      await import("./vision.mjs");
    const files = await FilesetResolver.forVisionTasks(
      new URL("./wasm", location.href).href,
    );
    const model = await HandLandmarker.createFromOptions(files, {
      baseOptions: {
        modelAssetPath: new URL("./hand.task", location.href).href,
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: c.confidence / 100,
      minTrackingConfidence: c.confidence / 100,
    });
    if (id !== camId) {
      model.close();
      return;
    }
    landmarker = model;
    const ctx = preview.getContext("2d"),
      draw = new DrawingUtils(ctx);
    tracker = new Gesture((op, x = 0, y = 0) =>
      api("gesture", { op, x, y }).catch((e) => {
        if (id === camId) {
          stopCamera();
          fail(e.message);
        }
      }),
    );
    let was = false,
      last = 0,
      old = -1;
    interval = setInterval(() => {
      try {
        const now = performance.now(),
          { armed, c } = get();
        if (video.currentTime === old) {
          if (now - last > 320) tracker.reset();
          return;
        }
        old = video.currentTime;
        last = now;
        const result = model.detectForVideo(video, now);
        ctx.drawImage(video, 0, 0, 640, 480);
        for (let p of result.landmarks) {
          draw.drawConnectors(p, HandLandmarker.HAND_CONNECTIONS, {
            color: "#62dfff",
            lineWidth: 2,
          });
          draw.drawLandmarks(p, { color: "#fff", radius: 2 });
        }
        const index = result.handedness.findIndex(
          (h) =>
            h[0].score >= c.confidence / 100 &&
            (c.hand === "Either" || h[0].categoryName !== c.hand),
        );
        const p = result.landmarks[index],
          pose = p ? classify(p) : null;
        report(pose || "No hand");
        if (!armed || armed !== was) tracker.reset();
        if (armed) tracker.frame(pose, p?.[8].x, p?.[8].y, now, c);
        was = armed;
      } catch (e) {
        stopCamera();
        fail(e.message);
      }
    }, 1000 / c.fps);
  } catch (e) {
    if (id === camId) stopCamera();
    throw e;
  }
}
export function picture(source) {
  const canvas = document.createElement("canvas");
  const w = source.videoWidth || source.naturalWidth,
    h = source.videoHeight || source.naturalHeight;
  const scale = Math.min(1, 1440 / w, 1000 / h);
  canvas.width = w * scale;
  canvas.height = h * scale;
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.78);
}
