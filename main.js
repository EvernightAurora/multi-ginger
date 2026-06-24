"use strict";

const CANVAS_SIZE = 720;
const FPS = 30;
const TEMPLATE_FRAME_COUNT = 5;
const TOTAL_FRAMES = 180;
const TEXT_BASE_FONT_SIZE = 74;
const EXPORT_SIZE = 300;

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const fileInput = document.getElementById("fileInput");
const addLayerBtn = document.getElementById("addLayerBtn");
const resetSceneBtn = document.getElementById("resetSceneBtn");
const exportBtn = document.getElementById("exportBtn");
const resultCard = document.getElementById("resultCard");
const resultImage = document.getElementById("resultImage");
const downloadBtn = document.getElementById("downloadBtn");
const protocolNotice = document.getElementById("protocolNotice");

const editImageBtn = document.getElementById("editImageBtn");
const editTextBtn = document.getElementById("editTextBtn");
const editLayerBtn = document.getElementById("editLayerBtn");

const imageScaleRange = document.getElementById("imageScaleRange");
const textEnabled = document.getElementById("textEnabled");
const textPrimaryInput = document.getElementById("textPrimaryInput");
const textSecondaryInput = document.getElementById("textSecondaryInput");
const textScaleRange = document.getElementById("textScaleRange");
const textColorInput = document.getElementById("textColorInput");

const layerList = document.getElementById("layerList");
const layerCountLabel = document.getElementById("layerCountLabel");
const layerNameInput = document.getElementById("layerNameInput");
const layerScaleRange = document.getElementById("layerScaleRange");
const layerOpacityRange = document.getElementById("layerOpacityRange");
const layerPhaseRange = document.getElementById("layerPhaseRange");
const layerBlendMode = document.getElementById("layerBlendMode");
const centerLayerBtn = document.getElementById("centerLayerBtn");
const duplicateLayerBtn = document.getElementById("duplicateLayerBtn");
const deleteLayerBtn = document.getElementById("deleteLayerBtn");

let userImage = null;
let frames = [];
let currentFrame = 0;
let animationId = null;
let latestResultUrl = null;
let layerIdSeed = 1;
let editTarget = "image";

const imageDefaults = { x: 0, y: 0, scale: 1 };
const textDefaults = {
  x: 280,
  y: 186,
  scale: 1,
  color: "#000000",
  enabled: true,
  primary: "HELLO!",
  secondary: "HI!",
};

const imageState = { ...imageDefaults };
const textState = { ...textDefaults };

let layers = [];
let selectedLayerId = null;

const dragState = {
  isDragging: false,
  pointerId: null,
  lastX: 0,
  lastY: 0,
};

function createLayer(partial = {}) {
  const index = layerIdSeed++;
  return {
    id: `layer-${index}`,
    name: partial.name ?? `生姜 ${index}`,
    x: partial.x ?? 0,
    y: partial.y ?? 0,
    scale: partial.scale ?? 1,
    opacity: partial.opacity ?? 1,
    phase: partial.phase ?? 0,
    visible: partial.visible ?? true,
    blendMode: partial.blendMode ?? "source-over",
  };
}

function resetLayers() {
  layers = [createLayer({ name: "生姜 1" })];
  selectedLayerId = layers[0].id;
}

function getSelectedLayer() {
  return layers.find((layer) => layer.id === selectedLayerId) || null;
}

function getTextForFrame(globalIdx) {
  const primary = textState.primary.trim() || "HELLO!";
  const secondary = textState.secondary.trim() || "HI!";
  if (globalIdx < 61) {
    return {
      alpha: calculateAlpha(globalIdx, 1, 8, 55, 61),
      text: primary,
    };
  }
  if (globalIdx < 122) {
    return {
      alpha: calculateAlpha(globalIdx, 62, 69, 116, 122),
      text: primary,
    };
  }
  return {
    alpha: calculateAlpha(globalIdx, 123, 130, 175, 180),
    text: secondary,
  };
}

function calculateAlpha(frameIdx, start, inEnd, outStart, end) {
  const frameNumber = frameIdx + 1;
  if (frameNumber < start || frameNumber > end) return 0;
  if (frameNumber <= inEnd) return (frameNumber - start + 1) / (inEnd - start + 1);
  if (frameNumber < outStart) return 1;
  return (end - frameNumber + 1) / (end - outStart + 1);
}

function getImageRect() {
  if (!userImage) return null;
  const baseScale = Math.min(CANVAS_SIZE / userImage.width, CANVAS_SIZE / userImage.height);
  const drawScale = baseScale * imageState.scale;
  const width = userImage.width * drawScale;
  const height = userImage.height * drawScale;
  return {
    x: (CANVAS_SIZE - width) / 2 + imageState.x,
    y: (CANVAS_SIZE - height) / 2 + imageState.y,
    width,
    height,
  };
}

function getLayerRect(layer) {
  const size = CANVAS_SIZE * layer.scale;
  return {
    x: (CANVAS_SIZE - size) / 2 + layer.x,
    y: (CANVAS_SIZE - size) / 2 + layer.y,
    size,
  };
}

function getTextRect(sampleText) {
  const label = sampleText || textState.primary.trim() || "HELLO!";
  const fontSize = TEXT_BASE_FONT_SIZE * textState.scale;
  ctx.save();
  ctx.font = `600 ${fontSize}px "Segoe UI", "PingFang SC", sans-serif`;
  const width = ctx.measureText(label).width;
  ctx.restore();
  const height = fontSize * 1.25;
  return {
    x: textState.x - width / 2 - 18,
    y: textState.y - height / 2,
    width: width + 36,
    height,
  };
}

function drawOverlay(targetCtx, frameInfo) {
  if (targetCtx !== ctx) return;
  targetCtx.save();
  targetCtx.strokeStyle = "#2563eb";
  targetCtx.lineWidth = 4;
  targetCtx.setLineDash([12, 8]);

  if (editTarget === "image" && frameInfo.imageRect) {
    const rect = frameInfo.imageRect;
    targetCtx.strokeRect(rect.x, rect.y, rect.width, rect.height);
  }

  if (editTarget === "text" && textState.enabled) {
    const rect = frameInfo.textRect;
    targetCtx.strokeRect(rect.x, rect.y, rect.width, rect.height);
  }

  if (editTarget === "layer" && frameInfo.selectedLayerRect) {
    const rect = frameInfo.selectedLayerRect;
    targetCtx.strokeRect(rect.x, rect.y, rect.size, rect.size);
  }

  targetCtx.restore();
}

function renderFrame(globalIdx, targetCtx = ctx) {
  targetCtx.save();
  targetCtx.fillStyle = "#ffffff";
  targetCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  targetCtx.restore();

  const frameInfo = {
    imageRect: null,
    textRect: null,
    selectedLayerRect: null,
  };

  const imageRect = getImageRect();
  if (imageRect && userImage) {
    frameInfo.imageRect = imageRect;
    targetCtx.drawImage(userImage, imageRect.x, imageRect.y, imageRect.width, imageRect.height);
  }

  const textFrame = getTextForFrame(globalIdx);
  frameInfo.textRect = getTextRect(textFrame.text);
  if (textState.enabled && textFrame.alpha > 0 && textFrame.text.trim()) {
    targetCtx.save();
    targetCtx.globalAlpha = textFrame.alpha;
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";
    targetCtx.fillStyle = textState.color;
    targetCtx.font = `600 ${TEXT_BASE_FONT_SIZE * textState.scale}px "Segoe UI", "PingFang SC", sans-serif`;
    targetCtx.fillText(textFrame.text, textState.x, textState.y);
    targetCtx.restore();
  }

  layers.forEach((layer) => {
    if (!layer.visible || frames.length === 0) return;
    const rect = getLayerRect(layer);
    const frameIndex = ((globalIdx % TEMPLATE_FRAME_COUNT) + layer.phase) % TEMPLATE_FRAME_COUNT;
    const sprite = frames[frameIndex];
    if (!sprite) return;

    targetCtx.save();
    targetCtx.globalAlpha = layer.opacity;
    targetCtx.globalCompositeOperation = layer.blendMode;
    targetCtx.drawImage(sprite, rect.x, rect.y, rect.size, rect.size);
    targetCtx.restore();

    if (layer.id === selectedLayerId) {
      frameInfo.selectedLayerRect = rect;
    }
  });

  drawOverlay(targetCtx, frameInfo);
}

function rerender() {
  renderFrame(currentFrame);
}

function updateTargetButtons() {
  [editImageBtn, editTextBtn, editLayerBtn].forEach((button) => {
    button.classList.toggle("is-active", button.dataset.target === editTarget);
  });
}

function updateProtocolNotice() {
  protocolNotice.hidden = location.protocol !== "file:";
}

function updateLayerList() {
  layerCountLabel.textContent = `${layers.length} 个图层`;
  if (layers.length === 0) {
    layerList.innerHTML = `<p class="helper">还没有图层，先点“添加生姜图层”。</p>`;
    return;
  }

  layerList.innerHTML = layers.map((layer) => `
    <div class="layer-item ${layer.id === selectedLayerId ? "is-selected" : ""}" data-layer-id="${layer.id}">
      <div class="layer-row">
        <strong>${escapeHtml(layer.name)}</strong>
        <button class="ghost-toggle ${layer.visible ? "" : "is-off"}" data-action="toggle-visibility" data-layer-id="${layer.id}">
          ${layer.visible ? "显示中" : "已隐藏"}
        </button>
      </div>
      <div class="layer-row">
        <span class="layer-meta">缩放 ${Math.round(layer.scale * 100)}% · 透明 ${Math.round(layer.opacity * 100)}% · 相位 ${layer.phase}</span>
        <button class="btn btn-small ${layer.id === selectedLayerId ? "is-active" : ""}" data-action="select-layer" data-layer-id="${layer.id}">
          ${layer.id === selectedLayerId ? "当前选中" : "选中"}
        </button>
      </div>
    </div>
  `).join("");
}

function updateLayerEditor() {
  const layer = getSelectedLayer();
  const disabled = !layer;

  [
    layerNameInput,
    layerScaleRange,
    layerOpacityRange,
    layerPhaseRange,
    layerBlendMode,
    centerLayerBtn,
    duplicateLayerBtn,
    deleteLayerBtn,
  ].forEach((node) => {
    node.disabled = disabled;
  });

  if (!layer) {
    layerNameInput.value = "";
    return;
  }

  layerNameInput.value = layer.name;
  layerScaleRange.value = String(Math.round(layer.scale * 100));
  layerOpacityRange.value = String(Math.round(layer.opacity * 100));
  layerPhaseRange.value = String(layer.phase);
  layerBlendMode.value = layer.blendMode;
}

function syncInputsFromState() {
  imageScaleRange.value = String(Math.round(imageState.scale * 100));
  textEnabled.checked = textState.enabled;
  textPrimaryInput.value = textState.primary;
  textSecondaryInput.value = textState.secondary;
  textScaleRange.value = String(Math.round(textState.scale * 100));
  textColorInput.value = textState.color;
  updateTargetButtons();
  updateLayerList();
  updateLayerEditor();
}

function selectLayer(layerId) {
  if (!layers.some((layer) => layer.id === layerId)) return;
  selectedLayerId = layerId;
  editTarget = "layer";
  syncInputsFromState();
  rerender();
}

function addLayer(partial = {}) {
  const nextIndex = layers.length + 1;
  const layer = createLayer({
    name: partial.name ?? `生姜 ${nextIndex}`,
    x: partial.x ?? 0,
    y: partial.y ?? 0,
    scale: partial.scale ?? 1,
    opacity: partial.opacity ?? 1,
    phase: partial.phase ?? ((nextIndex - 1) % TEMPLATE_FRAME_COUNT),
    visible: partial.visible ?? true,
    blendMode: partial.blendMode ?? "source-over",
  });
  layers.push(layer);
  selectLayer(layer.id);
}

function removeSelectedLayer() {
  const current = getSelectedLayer();
  if (!current) return;
  layers = layers.filter((layer) => layer.id !== current.id);
  selectedLayerId = layers[0]?.id ?? null;
  syncInputsFromState();
  rerender();
}

function duplicateSelectedLayer() {
  const current = getSelectedLayer();
  if (!current) return;
  addLayer({
    name: `${current.name} 副本`,
    x: current.x + 24,
    y: current.y + 24,
    scale: current.scale,
    opacity: current.opacity,
    phase: (current.phase + 1) % TEMPLATE_FRAME_COUNT,
    visible: current.visible,
    blendMode: current.blendMode,
  });
}

function resetScene() {
  Object.assign(imageState, imageDefaults);
  Object.assign(textState, textDefaults);
  resetLayers();
  editTarget = "image";
  syncInputsFromState();
  rerender();
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function beginDrag(pointerId, clientX, clientY) {
  if (editTarget === "layer" && !getSelectedLayer()) return;
  if (editTarget === "image" && !userImage) return;
  if (editTarget === "text" && !textState.enabled) return;

  dragState.isDragging = true;
  dragState.pointerId = pointerId;
  dragState.lastX = clientX;
  dragState.lastY = clientY;
  canvas.classList.add("is-dragging");
}

function moveDrag(pointerId, clientX, clientY) {
  if (!dragState.isDragging || dragState.pointerId !== pointerId) return;

  const rect = canvas.getBoundingClientRect();
  const scale = CANVAS_SIZE / rect.width;
  const dx = (clientX - dragState.lastX) * scale;
  const dy = (clientY - dragState.lastY) * scale;

  if (editTarget === "image") {
    imageState.x += dx;
    imageState.y += dy;
  } else if (editTarget === "text") {
    textState.x += dx;
    textState.y += dy;
  } else if (editTarget === "layer") {
    const layer = getSelectedLayer();
    if (layer) {
      layer.x += dx;
      layer.y += dy;
    }
  }

  dragState.lastX = clientX;
  dragState.lastY = clientY;
  rerender();
}

function endDrag(pointerId) {
  if (dragState.pointerId !== pointerId) return;
  dragState.isDragging = false;
  dragState.pointerId = null;
  canvas.classList.remove("is-dragging");
}

async function loadFrames() {
  const loaders = [];
  for (let i = 1; i <= TEMPLATE_FRAME_COUNT; i += 1) {
    loaders.push(loadImage(`assets/frames/frame_${String(i).padStart(3, "0")}.png`));
  }
  frames = await Promise.all(loaders);
  rerender();
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function startPreview() {
  if (animationId) cancelAnimationFrame(animationId);
  let lastTime = 0;
  const frameInterval = 1000 / FPS;

  function tick(time) {
    if (!lastTime) lastTime = time;
    const delta = time - lastTime;
    if (delta >= frameInterval) {
      renderFrame(currentFrame);
      currentFrame = (currentFrame + 1) % TOTAL_FRAMES;
      lastTime = time - (delta % frameInterval);
    }
    animationId = requestAnimationFrame(tick);
  }

  animationId = requestAnimationFrame(tick);
}

async function exportGif() {
  const originalLabel = exportBtn.textContent;
  exportBtn.disabled = true;
  exportBtn.textContent = "准备导出…";

  try {
    if (typeof window.GIF !== "function") {
      throw new Error("GIF 导出组件未加载成功");
    }

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = EXPORT_SIZE;
    tempCanvas.height = EXPORT_SIZE;
    const tempCtx = tempCanvas.getContext("2d");
    const scale = EXPORT_SIZE / CANVAS_SIZE;
    const gif = new window.GIF({
      workers: 2,
      quality: 8,
      width: EXPORT_SIZE,
      height: EXPORT_SIZE,
      workerScript: "gif.worker.js",
      transparent: null,
    });

    for (let i = 0; i < TOTAL_FRAMES; i += 1) {
      tempCtx.save();
      tempCtx.scale(scale, scale);
      renderFrame(i, tempCtx);
      tempCtx.restore();
      gif.addFrame(tempCtx, { copy: true, delay: 1000 / FPS });

      if (i % 15 === 0 || i === TOTAL_FRAMES - 1) {
        exportBtn.textContent = `导出中 ${Math.round(((i + 1) / TOTAL_FRAMES) * 100)}%`;
      }
    }

    exportBtn.textContent = "编码 GIF…";
    const blob = await new Promise((resolve, reject) => {
      gif.on("finished", resolve);
      gif.on("abort", () => reject(new Error("GIF 编码已中止")));
      gif.on("progress", (progress) => {
        exportBtn.textContent = `编码 GIF ${Math.round(progress * 100)}%`;
      });
      gif.render();
    });

    if (latestResultUrl) URL.revokeObjectURL(latestResultUrl);
    latestResultUrl = URL.createObjectURL(blob);
    resultImage.src = latestResultUrl;
    downloadBtn.href = latestResultUrl;
    resultCard.hidden = false;
    resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    console.error(error);
    alert(`导出失败：${error.message || "未知错误"}。如果你是直接双击打开网页，请改用本地服务器。`);
  } finally {
    exportBtn.disabled = false;
    exportBtn.textContent = originalLabel;
  }
}

fileInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (loadEvent) => {
    const img = new Image();
    img.onload = () => {
      userImage = img;
      Object.assign(imageState, imageDefaults);
      rerender();
    };
    img.src = loadEvent.target.result;
  };
  reader.readAsDataURL(file);
});

imageScaleRange.addEventListener("input", (event) => {
  imageState.scale = Number(event.target.value) / 100;
  rerender();
});

textEnabled.addEventListener("change", (event) => {
  textState.enabled = event.target.checked;
  rerender();
});

textPrimaryInput.addEventListener("input", (event) => {
  textState.primary = event.target.value;
  rerender();
});

textSecondaryInput.addEventListener("input", (event) => {
  textState.secondary = event.target.value;
  rerender();
});

textScaleRange.addEventListener("input", (event) => {
  textState.scale = Number(event.target.value) / 100;
  rerender();
});

textColorInput.addEventListener("input", (event) => {
  textState.color = event.target.value;
  rerender();
});

layerNameInput.addEventListener("input", (event) => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.name = event.target.value || "未命名图层";
  updateLayerList();
});

layerScaleRange.addEventListener("input", (event) => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.scale = Number(event.target.value) / 100;
  updateLayerList();
  rerender();
});

layerOpacityRange.addEventListener("input", (event) => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.opacity = Number(event.target.value) / 100;
  updateLayerList();
  rerender();
});

layerPhaseRange.addEventListener("input", (event) => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.phase = Number(event.target.value);
  updateLayerList();
  rerender();
});

layerBlendMode.addEventListener("change", (event) => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.blendMode = event.target.value;
  rerender();
});

layerList.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const action = target.dataset.action;
  const layerId = target.dataset.layerId || target.closest("[data-layer-id]")?.dataset.layerId;
  if (!layerId) return;

  if (action === "toggle-visibility") {
    const layer = layers.find((item) => item.id === layerId);
    if (!layer) return;
    layer.visible = !layer.visible;
    updateLayerList();
    rerender();
    return;
  }

  selectLayer(layerId);
});

editImageBtn.addEventListener("click", () => {
  editTarget = "image";
  updateTargetButtons();
  rerender();
});

editTextBtn.addEventListener("click", () => {
  editTarget = "text";
  updateTargetButtons();
  rerender();
});

editLayerBtn.addEventListener("click", () => {
  if (!getSelectedLayer() && layers.length > 0) selectedLayerId = layers[0].id;
  editTarget = "layer";
  updateTargetButtons();
  rerender();
});

addLayerBtn.addEventListener("click", () => addLayer());
duplicateLayerBtn.addEventListener("click", duplicateSelectedLayer);
deleteLayerBtn.addEventListener("click", removeSelectedLayer);
centerLayerBtn.addEventListener("click", () => {
  const layer = getSelectedLayer();
  if (!layer) return;
  layer.x = 0;
  layer.y = 0;
  rerender();
});

resetSceneBtn.addEventListener("click", () => {
  resetScene();
});

exportBtn.addEventListener("click", exportGif);

canvas.addEventListener("pointerdown", (event) => {
  beginDrag(event.pointerId, event.clientX, event.clientY);
  if (dragState.isDragging) {
    canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }
});

canvas.addEventListener("pointermove", (event) => {
  moveDrag(event.pointerId, event.clientX, event.clientY);
  if (dragState.isDragging) event.preventDefault();
});

canvas.addEventListener("pointerup", (event) => endDrag(event.pointerId));
canvas.addEventListener("pointercancel", (event) => endDrag(event.pointerId));
window.addEventListener("pointerup", (event) => endDrag(event.pointerId));

window.addEventListener("beforeunload", () => {
  if (latestResultUrl) URL.revokeObjectURL(latestResultUrl);
});

resetLayers();
syncInputsFromState();
updateProtocolNotice();
startPreview();
loadFrames().catch((error) => {
  console.error(error);
  alert("本地生姜帧素材加载失败，请确认 assets/frames 文件存在。");
});
