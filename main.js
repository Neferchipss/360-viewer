import * as THREE from "three";

const canvas = document.getElementById("viewer");
const dropzone = document.getElementById("dropzone");
const pickBtn = document.getElementById("pickBtn");
const fileInput = document.getElementById("fileInput");
const toolbar = document.getElementById("toolbar");
const uploadBtn = document.getElementById("uploadBtn");
const gyroBtn = document.getElementById("gyroBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");

let renderer, scene, camera, sphereMesh;
let lon = 0, lat = 0;
let targetLon = 0, targetLat = 0;
let isDragging = false;
let lastX = 0, lastY = 0;
let pinchStartDist = 0, pinchStartFov = 75;
let gyroEnabled = false;
let deviceOrientationHandler = null;
let baseAlpha = null;

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.classList.remove("hidden");
  setTimeout(() => errorEl.classList.add("hidden"), 3500);
}

function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.target = new THREE.Vector3(0, 0, 0);

  const geometry = new THREE.SphereGeometry(500, 60, 40);
  geometry.scale(-1, 1, 1); // view from inside

  const material = new THREE.MeshBasicMaterial({ color: 0x1a1d24 });
  sphereMesh = new THREE.Mesh(geometry, material);
  scene.add(sphereMesh);

  animate();
  window.addEventListener("resize", onResize);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);

  if (!gyroEnabled) {
    lat = Math.max(-85, Math.min(85, lat + (targetLat - lat) * 0.12));
    lon += (targetLon - lon) * 0.12;

    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon);

    camera.target.x = 500 * Math.sin(phi) * Math.cos(theta);
    camera.target.y = 500 * Math.cos(phi);
    camera.target.z = 500 * Math.sin(phi) * Math.sin(theta);
    camera.lookAt(camera.target);
  }

  renderer.render(scene, camera);
}

function loadTextureFromFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    showError("Please choose an image file.");
    return;
  }

  loadingEl.classList.remove("hidden");

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const ratio = img.width / img.height;
      if (Math.abs(ratio - 2) > 0.05) {
        showError(`Image is ${img.width}×${img.height} (ratio ${ratio.toFixed(2)}:1). Best results need a 2:1 equirectangular panorama.`);
      }

      const texture = new THREE.Texture(img);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
      texture.minFilter = THREE.LinearFilter;

      if (sphereMesh.material.map) sphereMesh.material.map.dispose();
      sphereMesh.material.map = texture;
      sphereMesh.material.color.set(0xffffff);
      sphereMesh.material.needsUpdate = true;

      dropzone.classList.add("hidden");
      toolbar.classList.remove("hidden");
      loadingEl.classList.add("hidden");
    };
    img.onerror = () => {
      loadingEl.classList.add("hidden");
      showError("Could not read that image.");
    };
    img.src = e.target.result;
  };
  reader.onerror = () => {
    loadingEl.classList.add("hidden");
    showError("Could not read that file.");
  };
  reader.readAsDataURL(file);
}

/* --- Pointer / touch drag look-around --- */
function onPointerDown(e) {
  if (gyroEnabled) return;
  isDragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
}

function onPointerMove(e) {
  if (!isDragging || gyroEnabled) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;

  targetLon -= dx * 0.18;
  targetLat += dy * 0.18;
}

function onPointerUp() {
  isDragging = false;
}

function getTouchDist(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

function onTouchStart(e) {
  if (e.touches.length === 2) {
    pinchStartDist = getTouchDist(e.touches);
    pinchStartFov = camera.fov;
  } else if (e.touches.length === 1 && !gyroEnabled) {
    isDragging = true;
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
  }
}

function onTouchMove(e) {
  if (e.touches.length === 2) {
    e.preventDefault();
    const dist = getTouchDist(e.touches);
    const scale = pinchStartDist / dist;
    camera.fov = THREE.MathUtils.clamp(pinchStartFov * scale, 30, 100);
    camera.updateProjectionMatrix();
  } else if (e.touches.length === 1 && isDragging && !gyroEnabled) {
    const dx = e.touches[0].clientX - lastX;
    const dy = e.touches[0].clientY - lastY;
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
    targetLon -= dx * 0.18;
    targetLat += dy * 0.18;
  }
}

function onTouchEnd() {
  isDragging = false;
}

function onWheel(e) {
  e.preventDefault();
  camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.05, 30, 100);
  camera.updateProjectionMatrix();
}

/* --- Gyroscope control --- */
function onDeviceOrientation(e) {
  if (e.alpha === null) return;
  if (baseAlpha === null) baseAlpha = e.alpha;

  const alpha = THREE.MathUtils.degToRad(e.alpha);
  const beta = THREE.MathUtils.degToRad(e.beta);
  const gamma = THREE.MathUtils.degToRad(e.gamma);
  const orient = window.orientation ? THREE.MathUtils.degToRad(window.orientation) : 0;

  const euler = new THREE.Euler();
  euler.set(beta, alpha, -gamma, "YXZ");

  const quaternion = new THREE.Quaternion().setFromEuler(euler);
  quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -orient));
  quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));

  camera.quaternion.copy(quaternion);
}

async function toggleGyro() {
  if (!gyroEnabled) {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") {
          showError("Motion permission denied.");
          return;
        }
      } catch (err) {
        showError("Could not request motion permission.");
        return;
      }
    }
    baseAlpha = null;
    deviceOrientationHandler = onDeviceOrientation;
    window.addEventListener("deviceorientation", deviceOrientationHandler, true);
    gyroEnabled = true;
    gyroBtn.classList.add("active");
  } else {
    if (deviceOrientationHandler) {
      window.removeEventListener("deviceorientation", deviceOrientationHandler, true);
      deviceOrientationHandler = null;
    }
    gyroEnabled = false;
    gyroBtn.classList.remove("active");
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

/* --- Wiring --- */
pickBtn.addEventListener("click", () => fileInput.click());
uploadBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (file) loadTextureFromFile(file);
  fileInput.value = "";
});

["dragenter", "dragover"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  })
);
["dragleave", "drop"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  })
);
dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (file) loadTextureFromFile(file);
});

canvas.addEventListener("pointerdown", onPointerDown);
window.addEventListener("pointermove", onPointerMove);
window.addEventListener("pointerup", onPointerUp);
canvas.addEventListener("touchstart", onTouchStart, { passive: true });
canvas.addEventListener("touchmove", onTouchMove, { passive: false });
canvas.addEventListener("touchend", onTouchEnd, { passive: true });
canvas.addEventListener("wheel", onWheel, { passive: false });

gyroBtn.addEventListener("click", toggleGyro);
fullscreenBtn.addEventListener("click", toggleFullscreen);

initScene();
