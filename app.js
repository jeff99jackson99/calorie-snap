const STORAGE_MEALS = "calorie-snap-meals";
const STORAGE_KEY = "calorie-snap-gemini-key";
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"];

const els = {
  todayTotal: document.getElementById("todayTotal"),
  todayMeals: document.getElementById("todayMeals"),
  weekTotal: document.getElementById("weekTotal"),
  weekDays: document.getElementById("weekDays"),
  mealList: document.getElementById("mealList"),
  emptyState: document.getElementById("emptyState"),
  snapBtn: document.getElementById("snapBtn"),
  manualBtn: document.getElementById("manualBtn"),
  settingsBtn: document.getElementById("settingsBtn"),
  cameraInput: document.getElementById("cameraInput"),
  libraryInput: document.getElementById("libraryInput"),
  captureSheet: document.getElementById("captureSheet"),
  takePhotoBtn: document.getElementById("takePhotoBtn"),
  choosePhotoBtn: document.getElementById("choosePhotoBtn"),
  closeCaptureBtn: document.getElementById("closeCaptureBtn"),
  reviewSheet: document.getElementById("reviewSheet"),
  reviewStatus: document.getElementById("reviewStatus"),
  previewImage: document.getElementById("previewImage"),
  reviewForm: document.getElementById("reviewForm"),
  mealNameInput: document.getElementById("mealNameInput"),
  mealCaloriesInput: document.getElementById("mealCaloriesInput"),
  itemList: document.getElementById("itemList"),
  confidenceHint: document.getElementById("confidenceHint"),
  discardBtn: document.getElementById("discardBtn"),
  settingsSheet: document.getElementById("settingsSheet"),
  settingsForm: document.getElementById("settingsForm"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  testKeyBtn: document.getElementById("testKeyBtn"),
  closeSettingsBtn: document.getElementById("closeSettingsBtn"),
  clearDataBtn: document.getElementById("clearDataBtn"),
  toast: document.getElementById("toast"),
};

const state = {
  meals: [],
  draft: null,
};

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function sameDay(a, b) {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

function formatTime(iso) {
  return new Date(iso).toLocaleString([], {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function toast(message) {
  els.toast.hidden = false;
  els.toast.textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2800);
}

function loadMeals() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_MEALS) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveMeals(meals) {
  localStorage.setItem(STORAGE_MEALS, JSON.stringify(meals));
}

function pruneMeals(meals) {
  const cutoff = Date.now() - RETENTION_MS;
  return meals.filter((meal) => new Date(meal.createdAt).getTime() >= cutoff);
}

function persist() {
  state.meals = pruneMeals(state.meals).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  saveMeals(state.meals);
}

function getApiKey() {
  return (localStorage.getItem(STORAGE_KEY) || "").trim();
}

function caloriesOn(day, meals = state.meals) {
  return meals
    .filter((meal) => sameDay(meal.createdAt, day))
    .reduce((sum, meal) => sum + Number(meal.calories || 0), 0);
}

function render() {
  persist();
  const today = new Date();
  const todayMeals = state.meals.filter((meal) => sameDay(meal.createdAt, today));
  const todayCals = todayMeals.reduce((sum, meal) => sum + Number(meal.calories || 0), 0);
  const weekCals = state.meals.reduce((sum, meal) => sum + Number(meal.calories || 0), 0);

  els.todayTotal.textContent = String(Math.round(todayCals));
  els.todayMeals.textContent = `${todayMeals.length} meal${todayMeals.length === 1 ? "" : "s"}`;
  els.weekTotal.textContent = String(Math.round(weekCals));

  const dayTotals = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = startOfDay(today);
    day.setDate(day.getDate() - i);
    dayTotals.push({ day, total: caloriesOn(day) });
  }
  const max = Math.max(1, ...dayTotals.map((entry) => entry.total));

  els.weekDays.innerHTML = dayTotals
    .map(({ day, total }) => {
      const height = Math.max(8, Math.round((total / max) * 100));
      const isToday = sameDay(day, today);
      return `<li class="week-day${isToday ? " week-day--today" : ""}">
        <div class="week-day__bar" aria-hidden="true"><div class="week-day__fill" style="height:${height}%"></div></div>
        <span class="week-day__value">${Math.round(total)}</span>
        <span class="week-day__label">${day.toLocaleDateString([], { weekday: "narrow" })}</span>
      </li>`;
    })
    .join("");

  els.emptyState.hidden = state.meals.length > 0;
  els.mealList.innerHTML = state.meals
    .map((meal) => {
      const thumb = meal.thumb
        ? `<img class="meal__thumb" src="${meal.thumb}" alt="" />`
        : `<div class="meal__placeholder" aria-hidden="true">🍽</div>`;
      return `<article class="meal">
        ${thumb}
        <div>
          <p class="meal__name">${escapeHtml(meal.name)}</p>
          <p class="meal__meta">${formatTime(meal.createdAt)}</p>
          <button class="meal__delete" type="button" data-delete="${meal.id}">Delete</button>
        </div>
        <p class="meal__cals">${Math.round(meal.calories)}<br /><span class="meal__meta">cal</span></p>
      </article>`;
    })
    .join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function openSheet(sheet) {
  sheet.hidden = false;
}

function closeSheet(sheet) {
  sheet.hidden = true;
}

function fileToImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that photo. Try a JPEG or PNG."));
    };
    image.src = url;
  });
}

function drawResized(image, maxSize, quality) {
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

function dataUrlToBase64(dataUrl) {
  return dataUrl.split(",")[1];
}

function parseEstimate(text) {
  const cleaned = String(text || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  const data = JSON.parse(cleaned);
  const items = Array.isArray(data.items) ? data.items : [];
  const normalizedItems = items
    .map((item) => ({
      name: String(item.name || "Item").slice(0, 80),
      portion: String(item.portion || "").slice(0, 80),
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
    }))
    .filter((item) => item.name);
  const summed = normalizedItems.reduce((sum, item) => sum + item.calories, 0);
  const total = Math.max(0, Math.round(Number(data.total_calories) || summed));
  return {
    name: String(data.meal_name || "Meal").slice(0, 80),
    calories: total,
    items: normalizedItems,
    confidence: ["low", "medium", "high"].includes(data.confidence) ? data.confidence : "medium",
    notes: String(data.notes || "Estimate only. Adjust if you know the portion better.").slice(0, 240),
  };
}

async function callGemini(apiKey, model, imageBase64) {
  const prompt = `You estimate calories from a meal photo.
Return only JSON with this exact shape:
{
  "meal_name": "short meal name",
  "items": [{"name": "food", "portion": "approx portion", "calories": 0}],
  "total_calories": 0,
  "confidence": "low",
  "notes": "one short caveat"
}
Rules:
- Estimate typical restaurant or home portions visible in the photo.
- total_calories must equal the sum of item calories.
- If the photo is unclear, still give a reasonable estimate and set confidence to low.
- Use integers for calories.`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inline_data: { mime_type: "image/jpeg", data: imageBase64 } },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || `Gemini error ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
  if (!text) throw new Error("Gemini returned an empty estimate.");
  return parseEstimate(text);
}

async function estimateMeal(imageBase64) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("Add your free Gemini API key in Settings first.");
  }

  let lastError = null;
  for (const model of MODELS) {
    try {
      return await callGemini(apiKey, model, imageBase64);
    } catch (error) {
      lastError = error;
      if (error.status === 400 || error.status === 401 || error.status === 403) break;
    }
  }
  throw lastError || new Error("Could not estimate this meal.");
}

function showReview({ preview, estimate, source }) {
  state.draft = {
    preview,
    source,
    estimate,
  };
  els.previewImage.src = preview;
  els.previewImage.hidden = !preview;
  els.reviewStatus.textContent = source === "ai" ? "Check the estimate, then save." : "Enter the meal details.";
  els.mealNameInput.value = estimate.name;
  els.mealCaloriesInput.value = String(estimate.calories);
  els.itemList.innerHTML = estimate.items
    .map(
      (item) => `<div class="item"><span>${escapeHtml(item.name)}${item.portion ? ` · ${escapeHtml(item.portion)}` : ""}</span><strong>${item.calories}</strong></div>`
    )
    .join("");
  els.confidenceHint.textContent = estimate.notes;
  els.reviewForm.hidden = false;
  openSheet(els.reviewSheet);
}

async function handlePhoto(file) {
  if (!file) return;
  closeSheet(els.captureSheet);
  openSheet(els.reviewSheet);
  els.reviewForm.hidden = true;
  els.previewImage.hidden = true;
  els.reviewStatus.textContent = "Preparing photo…";

  try {
    const image = await fileToImage(file);
    const preview = drawResized(image, 960, 0.72);
    const thumb = drawResized(image, 160, 0.55);
    els.previewImage.src = preview;
    els.previewImage.hidden = false;

    if (!getApiKey()) {
      showReview({
        preview,
        source: "manual",
        estimate: {
          name: "Meal",
          calories: 0,
          items: [],
          notes: "No Gemini key yet. Enter calories yourself, or add a key in Settings for photo estimates.",
        },
      });
      state.draft.thumb = thumb;
      return;
    }

    els.reviewStatus.textContent = "Estimating calories with Gemini…";
    const estimate = await estimateMeal(dataUrlToBase64(preview));
    showReview({ preview, estimate, source: "ai" });
    state.draft.thumb = thumb;
  } catch (error) {
    els.reviewStatus.textContent = error.message || "Could not estimate this meal.";
    els.reviewForm.hidden = false;
    els.mealNameInput.value = "Meal";
    els.mealCaloriesInput.value = "0";
    els.itemList.innerHTML = "";
    els.confidenceHint.textContent = "You can still save a manual calorie amount.";
    state.draft = {
      preview: els.previewImage.src || "",
      source: "manual",
      thumb: "",
      estimate: { name: "Meal", calories: 0, items: [], notes: "" },
    };
  }
}

function resetReview() {
  state.draft = null;
  els.reviewForm.reset();
  els.itemList.innerHTML = "";
  els.previewImage.removeAttribute("src");
  closeSheet(els.reviewSheet);
}

els.snapBtn.addEventListener("click", () => openSheet(els.captureSheet));
els.closeCaptureBtn.addEventListener("click", () => closeSheet(els.captureSheet));
els.takePhotoBtn.addEventListener("click", () => els.cameraInput.click());
els.choosePhotoBtn.addEventListener("click", () => els.libraryInput.click());
els.cameraInput.addEventListener("change", () => {
  handlePhoto(els.cameraInput.files[0]);
  els.cameraInput.value = "";
});
els.libraryInput.addEventListener("change", () => {
  handlePhoto(els.libraryInput.files[0]);
  els.libraryInput.value = "";
});

els.manualBtn.addEventListener("click", () => {
  showReview({
    preview: "",
    source: "manual",
    estimate: {
      name: "",
      calories: 0,
      items: [],
      notes: "Manual entry. Use this when you already know the calories.",
    },
  });
});

els.discardBtn.addEventListener("click", resetReview);

els.reviewForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.mealNameInput.value.trim() || "Meal";
  const calories = Math.max(0, Math.round(Number(els.mealCaloriesInput.value) || 0));
  state.meals.unshift({
    id: uid(),
    createdAt: new Date().toISOString(),
    name,
    calories,
    items: state.draft?.estimate?.items || [],
    thumb: state.draft?.thumb || "",
    source: state.draft?.source || "manual",
  });
  persist();
  resetReview();
  render();
  toast("Meal saved");
});

els.mealList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  const id = button.getAttribute("data-delete");
  state.meals = state.meals.filter((meal) => meal.id !== id);
  persist();
  render();
  toast("Meal deleted");
});

els.settingsBtn.addEventListener("click", () => {
  els.apiKeyInput.value = getApiKey();
  openSheet(els.settingsSheet);
});
els.closeSettingsBtn.addEventListener("click", () => closeSheet(els.settingsSheet));

els.settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const key = els.apiKeyInput.value.trim();
  if (key) localStorage.setItem(STORAGE_KEY, key);
  else localStorage.removeItem(STORAGE_KEY);
  toast(key ? "API key saved on this phone" : "API key removed");
});

els.testKeyBtn.addEventListener("click", async () => {
  const key = els.apiKeyInput.value.trim();
  if (!key) {
    toast("Paste a Gemini API key first");
    return;
  }
  els.testKeyBtn.disabled = true;
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with the word OK." }] }],
        }),
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error?.message || "Key test failed");
    localStorage.setItem(STORAGE_KEY, key);
    toast("Gemini key works");
  } catch (error) {
    toast(error.message || "Could not test that key");
  } finally {
    els.testKeyBtn.disabled = false;
  }
});

els.clearDataBtn.addEventListener("click", () => {
  if (!confirm("Erase every saved meal on this phone?")) return;
  state.meals = [];
  persist();
  render();
  toast("All meals erased");
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") render();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

state.meals = pruneMeals(loadMeals());
persist();
render();

if (!getApiKey()) {
  toast("Add a free Gemini key in Settings to estimate photos");
}
