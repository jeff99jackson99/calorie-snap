const STORAGE_MEALS = "calorie-snap-meals";
const STORAGE_KEY = "calorie-snap-gemini-key";
const STORAGE_AUTH = "calorie-snap-auth";
const STORAGE_VAULT = "calorie-snap-vault";
const STORAGE_REMEMBER = "calorie-snap-remember";
const STORAGE_USERS = "calorie-snap-users";
const STORAGE_SESSION = "calorie-snap-session";
const STORAGE_SYNC = "calorie-snap-sync";
const STORAGE_SYNC_META = "calorie-snap-sync-meta";
const APP_VERSION = "10";
const TARGET_MIN = 1500;
const TARGET_MAX = 2500;
const TARGET_DEFAULT = 1500;
const SYNC_URL = "https://jsonstorage.com";
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"];
const PIN_PATTERN = /^\d{4,8}$/;

const els = {
  lockScreen: document.getElementById("lockScreen"),
  lockTitle: document.getElementById("lockTitle"),
  lockCopy: document.getElementById("lockCopy"),
  lockForm: document.getElementById("lockForm"),
  nameField: document.getElementById("nameField"),
  nameInput: document.getElementById("nameInput"),
  pinLabel: document.getElementById("pinLabel"),
  pinInput: document.getElementById("pinInput"),
  confirmField: document.getElementById("confirmField"),
  pinConfirmInput: document.getElementById("pinConfirmInput"),
  lockError: document.getElementById("lockError"),
  lockSubmit: document.getElementById("lockSubmit"),
  userPick: document.getElementById("userPick"),
  backToUsersBtn: document.getElementById("backToUsersBtn"),
  showJoinBtn: document.getElementById("showJoinBtn"),
  joinForm: document.getElementById("joinForm"),
  syncCodeInput: document.getElementById("syncCodeInput"),
  cancelJoinBtn: document.getElementById("cancelJoinBtn"),
  connectForm: document.getElementById("connectForm"),
  connectCodeInput: document.getElementById("connectCodeInput"),
  appRoot: document.getElementById("appRoot"),
  userEyebrow: document.getElementById("userEyebrow"),
  targetValue: document.getElementById("targetValue"),
  targetSlider: document.getElementById("targetSlider"),
  targetFill: document.getElementById("targetFill"),
  targetMeta: document.getElementById("targetMeta"),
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
  apiKeyStatus: document.getElementById("apiKeyStatus"),
  apiKeyField: document.getElementById("apiKeyField"),
  apiKeyHelp: document.getElementById("apiKeyHelp"),
  saveKeyBtn: document.getElementById("saveKeyBtn"),
  replaceKeyBtn: document.getElementById("replaceKeyBtn"),
  testKeyBtn: document.getElementById("testKeyBtn"),
  closeSettingsBtn: document.getElementById("closeSettingsBtn"),
  currentUserHint: document.getElementById("currentUserHint"),
  addUserForm: document.getElementById("addUserForm"),
  newUserNameInput: document.getElementById("newUserNameInput"),
  newUserPinInput: document.getElementById("newUserPinInput"),
  settingsUserList: document.getElementById("settingsUserList"),
  changePinForm: document.getElementById("changePinForm"),
  newPinInput: document.getElementById("newPinInput"),
  switchUserBtn: document.getElementById("switchUserBtn"),
  lockAppBtn: document.getElementById("lockAppBtn"),
  removeUserBtn: document.getElementById("removeUserBtn"),
  clearDataBtn: document.getElementById("clearDataBtn"),
  syncStatus: document.getElementById("syncStatus"),
  shareLinkInput: document.getElementById("shareLinkInput"),
  copyShareBtn: document.getElementById("copyShareBtn"),
  syncNowBtn: document.getElementById("syncNowBtn"),
  toast: document.getElementById("toast"),
};

const syncState = {
  timer: null,
  running: false,
  queued: false,
  retryAt: 0,
};

const state = {
  meals: [],
  draft: null,
  apiKey: "",
  targetCal: 1500,
  vaultKey: null,
  unlocked: false,
  userId: null,
  selectedUserId: null,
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

function bytesToB64(bytes) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function b64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function vaultKeyFor(userId) {
  return `calorie-snap-vault-${userId}`;
}

function readUsers() {
  const users = readJson(STORAGE_USERS, []);
  return Array.isArray(users) ? users : [];
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
  touchSyncMeta();
  queueSync();
}

function currentUser() {
  return readUsers().find((user) => user.id === state.userId) || null;
}

function cleanName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 24);
}

async function derivePinKey(pin, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptBytes(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
  return { iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(cipher)) };
}

async function decryptBytes(key, payload) {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64ToBytes(payload.iv) },
    key,
    b64ToBytes(payload.data)
  );
  return new Uint8Array(plain);
}

async function encryptJson(key, value) {
  return encryptBytes(key, new TextEncoder().encode(JSON.stringify(value)));
}

async function decryptJson(key, payload) {
  const bytes = await decryptBytes(key, payload);
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function createVaultKey() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

async function exportVaultKey(key) {
  return bytesToB64(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
}

async function importVaultKey(rawB64) {
  return crypto.subtle.importKey("raw", b64ToBytes(rawB64), "AES-GCM", true, ["encrypt", "decrypt"]);
}

function legacyMeals() {
  const raw = readJson(STORAGE_MEALS, []);
  return Array.isArray(raw) ? raw : [];
}

function legacyApiKey() {
  return (localStorage.getItem(STORAGE_KEY) || "").trim();
}

function clearLegacyStorage() {
  localStorage.removeItem(STORAGE_MEALS);
  localStorage.removeItem(STORAGE_AUTH);
  localStorage.removeItem(STORAGE_VAULT);
  localStorage.removeItem(STORAGE_REMEMBER);
}

function readStoredGeminiKey() {
  return (localStorage.getItem(STORAGE_KEY) || "").trim();
}

function saveStoredGeminiKey(key) {
  const value = String(key || "").trim();
  if (!value) return;
  localStorage.setItem(STORAGE_KEY, value);
}

function rememberGeminiKey(key) {
  const value = String(key || "").trim();
  if (!value) return readStoredGeminiKey();
  state.apiKey = value;
  saveStoredGeminiKey(value);
  return value;
}

function pruneMeals(meals) {
  const cutoff = Date.now() - RETENTION_MS;
  return meals.filter((meal) => new Date(meal.createdAt).getTime() >= cutoff);
}

function migrateLegacyAuth() {
  if (readUsers().length) return;
  const auth = readJson(STORAGE_AUTH, null);
  const vault = localStorage.getItem(STORAGE_VAULT);
  if (!auth || !vault) return;
  const id = "user-legacy";
  saveUsers([
    {
      id,
      name: "Me",
      salt: auth.salt,
      wrappedKey: auth.wrappedKey,
      verifier: auth.verifier,
    },
  ]);
  localStorage.setItem(vaultKeyFor(id), vault);
  const remembered = localStorage.getItem(STORAGE_REMEMBER);
  if (remembered) {
    localStorage.setItem(STORAGE_SESSION, JSON.stringify({ userId: id, key: remembered }));
  }
  clearLegacyStorage();
}

async function saveVault() {
  if (!state.vaultKey || !state.userId) return;
  state.meals = pruneMeals(state.meals).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  const thumbs = readJson("calorie-snap-thumbs", {});
  for (const meal of state.meals) {
    if (meal.thumb) thumbs[meal.id] = meal.thumb;
  }
  localStorage.setItem("calorie-snap-thumbs", JSON.stringify(thumbs));
  const apiKey = rememberGeminiKey(state.apiKey || readStoredGeminiKey());
  const payload = await encryptJson(state.vaultKey, {
    meals: state.meals.map((meal) => ({ ...meal, thumb: "" })),
    apiKey,
    targetCal: clampTarget(state.targetCal),
  });
  localStorage.setItem(vaultKeyFor(state.userId), JSON.stringify(payload));
  const meta = readJson(STORAGE_SYNC_META, {});
  meta.vaults = meta.vaults || {};
  meta.vaults[state.userId] = new Date().toISOString();
  localStorage.setItem(STORAGE_SYNC_META, JSON.stringify(meta));
}

async function loadVault() {
  const payload = readJson(vaultKeyFor(state.userId), null);
  if (!payload || !state.vaultKey) {
    state.meals = [];
    state.apiKey = readStoredGeminiKey();
    state.targetCal = TARGET_DEFAULT;
    return;
  }
  const vault = await decryptJson(state.vaultKey, payload);
  const thumbs = readJson("calorie-snap-thumbs", {});
  state.meals = Array.isArray(vault.meals)
    ? vault.meals.map((meal) => ({ ...meal, thumb: meal.thumb || thumbs[meal.id] || "" }))
    : [];
  const vaultApiKey = String(vault.apiKey || "").trim();
  const storedApiKey = readStoredGeminiKey();
  state.apiKey = storedApiKey || vaultApiKey;
  if (state.apiKey) saveStoredGeminiKey(state.apiKey);
  state.targetCal = clampTarget(vault.targetCal);
  if (state.apiKey && state.apiKey !== vaultApiKey) await saveVault();
}

function clampTarget(value) {
  const amount = Math.round(Number(value) || TARGET_DEFAULT);
  const stepped = Math.round(amount / 50) * 50;
  return Math.min(TARGET_MAX, Math.max(TARGET_MIN, stepped));
}

async function makeUserRecord(name, pin, vaultKey) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const pinKey = await derivePinKey(pin, salt);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", vaultKey));
  return {
    id: uid(),
    name,
    salt: bytesToB64(salt),
    wrappedKey: await encryptBytes(pinKey, raw),
    verifier: await encryptJson(vaultKey, { ok: true }),
    updatedAt: new Date().toISOString(),
  };
}

async function unwrapUserKey(user, pin) {
  const pinKey = await derivePinKey(pin, b64ToBytes(user.salt));
  const raw = await decryptBytes(pinKey, user.wrappedKey);
  const vaultKey = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
  const verifier = await decryptJson(vaultKey, user.verifier);
  if (!verifier?.ok) throw new Error("PIN check failed.");
  return vaultKey;
}

async function pinInUse(pin, exceptUserId = null) {
  for (const user of readUsers()) {
    if (user.id === exceptUserId) continue;
    try {
      await unwrapUserKey(user, pin);
      return true;
    } catch {
      // Different PIN.
    }
  }
  return false;
}

function rememberSession(userId, rawB64) {
  localStorage.setItem(STORAGE_SESSION, JSON.stringify({ userId, key: rawB64 }));
}

function forgetSession() {
  localStorage.removeItem(STORAGE_SESSION);
}

function getApiKey() {
  return rememberGeminiKey(state.apiKey || readStoredGeminiKey());
}

function renderApiKeySettings(replacing = false) {
  const saved = Boolean(getApiKey());
  const showField = !saved || replacing;
  els.apiKeyStatus.textContent = saved
    ? "Gemini key is saved for every person. You will not be asked for it again."
    : "Paste the Gemini key once. It stays saved for every person.";
  els.apiKeyField.hidden = !showField;
  els.apiKeyHelp.hidden = !showField;
  els.saveKeyBtn.hidden = !showField;
  els.testKeyBtn.hidden = !showField;
  els.replaceKeyBtn.hidden = !saved || replacing;
  els.apiKeyInput.value = showField && replacing ? "" : getApiKey();
}

function caloriesOn(day, meals = state.meals) {
  return meals
    .filter((meal) => sameDay(meal.createdAt, day))
    .reduce((sum, meal) => sum + Number(meal.calories || 0), 0);
}

async function persist() {
  await saveVault();
  queueSync();
}

function renderUserLists() {
  const users = readUsers();
  els.userPick.innerHTML = users
    .map(
      (user) =>
        `<button class="user-pick__btn" type="button" data-user="${escapeHtml(user.id)}">${escapeHtml(user.name)}</button>`
    )
    .join("");
  els.settingsUserList.innerHTML = users
    .map((user) => {
      const current = user.id === state.userId ? " · you" : "";
      return `<div class="user-list__item"><span>${escapeHtml(user.name)}${current}</span></div>`;
    })
    .join("");
  const user = currentUser();
  els.currentUserHint.textContent = user
    ? `Signed in as ${user.name}. Each person keeps a separate meal log.`
    : "Each person keeps a separate meal log.";
  els.removeUserBtn.hidden = users.length < 2;
}

async function render() {
  if (!state.unlocked) return;
  const user = currentUser();
  els.userEyebrow.textContent = user ? `${user.name} · last 7 days` : "Last 7 days";
  const today = new Date();
  const todayMeals = state.meals.filter((meal) => sameDay(meal.createdAt, today));
  const todayCals = todayMeals.reduce((sum, meal) => sum + Number(meal.calories || 0), 0);
  const weekCals = state.meals.reduce((sum, meal) => sum + Number(meal.calories || 0), 0);

  const target = clampTarget(state.targetCal);
  const weekTarget = target * 7;
  const todayPct = Math.min(100, Math.round((todayCals / target) * 100));
  els.targetValue.textContent = String(target);
  els.targetSlider.value = String(target);
  els.targetFill.style.width = `${todayPct}%`;
  els.targetFill.classList.toggle("target__fill--over", todayCals > target);
  els.targetMeta.textContent = `${Math.round(todayCals)} of ${target} today · ${Math.round(weekCals)} of ${weekTarget} this week`;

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
  renderUserLists();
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

function showLockError(message) {
  els.lockError.hidden = !message;
  els.lockError.textContent = message || "";
}

function setLockMode(mode) {
  const creating = mode === "create";
  const picking = mode === "pick";
  const unlocking = mode === "unlock";
  els.lockTitle.textContent = creating
    ? "Create your profile"
    : picking
      ? "Who is logging?"
      : `Hi ${readUsers().find((user) => user.id === state.selectedUserId)?.name || "there"}`;
  els.lockCopy.textContent = creating
    ? "If meals are already saved on your phone, open that log. Create a new profile only on the first device."
    : picking
      ? "Choose a person, then enter their PIN."
      : "Enter this person’s PIN. If this computer does not show the phone meals, connect with the phone share link.";
  els.userPick.hidden = !picking;
  els.lockForm.hidden = picking;
  els.nameField.hidden = !creating;
  els.nameInput.required = creating;
  els.confirmField.hidden = !creating;
  els.pinConfirmInput.required = creating;
  els.pinInput.required = !picking;
  els.pinInput.autocomplete = creating ? "new-password" : "current-password";
  els.lockSubmit.textContent = creating ? "Save profile and continue" : "Unlock";
  els.backToUsersBtn.hidden = !unlocking || readUsers().length < 2;
  els.lockForm.dataset.mode = mode;
  els.joinForm.hidden = true;
  els.showJoinBtn.hidden = false;
  showLockError("");
  els.nameInput.value = "";
  els.pinInput.value = "";
  els.pinConfirmInput.value = "";
  if (picking) renderUserLists();
}

function showLock(mode) {
  state.unlocked = false;
  state.vaultKey = null;
  state.meals = [];
  state.apiKey = readStoredGeminiKey();
  state.targetCal = TARGET_DEFAULT;
  state.userId = null;
  if (mode !== "unlock") state.selectedUserId = null;
  els.appRoot.hidden = true;
  els.lockScreen.hidden = false;
  closeSheet(els.settingsSheet);
  closeSheet(els.captureSheet);
  closeSheet(els.reviewSheet);
  setLockMode(mode);
  if (mode !== "pick") els.pinInput.focus();
}

async function enterApp() {
  state.unlocked = true;
  els.lockScreen.hidden = true;
  els.appRoot.hidden = false;
  await loadVault();
  await render();
}

async function setupFirstUser(name, pin) {
  const vaultKey = await createVaultKey();
  const user = await makeUserRecord(name, pin, vaultKey);
  saveUsers([user]);
  state.userId = user.id;
  state.vaultKey = vaultKey;
  state.meals = pruneMeals(legacyMeals());
  state.apiKey = legacyApiKey() || readStoredGeminiKey();
  if (state.apiKey) saveStoredGeminiKey(state.apiKey);
  await saveVault();
  clearLegacyStorage();
  rememberSession(user.id, await exportVaultKey(vaultKey));
  await enterApp();
}

async function unlockSelectedUser(pin) {
  const user = readUsers().find((entry) => entry.id === state.selectedUserId);
  if (!user) throw new Error("Choose a person first.");
  const vaultKey = await unwrapUserKey(user, pin);
  state.userId = user.id;
  state.vaultKey = vaultKey;
  rememberSession(user.id, await exportVaultKey(vaultKey));
  await enterApp();
}

async function unlockRemembered() {
  migrateLegacyAuth();
  const session = readJson(STORAGE_SESSION, null);
  if (!session?.userId || !session?.key) return false;
  const user = readUsers().find((entry) => entry.id === session.userId);
  if (!user) return false;
  try {
    state.vaultKey = await importVaultKey(session.key);
    const verifier = await decryptJson(state.vaultKey, user.verifier);
    if (!verifier?.ok) throw new Error("Remembered unlock failed.");
    state.userId = user.id;
    await enterApp();
    return true;
  } catch {
    forgetSession();
    return false;
  }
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
          notes: "Enter the calories yourself. A Gemini key can be saved once in Settings for photo estimates.",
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

els.userPick.addEventListener("click", (event) => {
  const button = event.target.closest("[data-user]");
  if (!button) return;
  state.selectedUserId = button.getAttribute("data-user");
  setLockMode("unlock");
  els.pinInput.focus();
});

els.backToUsersBtn.addEventListener("click", () => {
  state.selectedUserId = null;
  setLockMode("pick");
});

els.lockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const pin = els.pinInput.value.trim();
  if (!PIN_PATTERN.test(pin)) {
    showLockError("Use 4 to 8 digits.");
    return;
  }

  els.lockSubmit.disabled = true;
  try {
    if (els.lockForm.dataset.mode === "create") {
      const name = cleanName(els.nameInput.value);
      if (!name) {
        showLockError("Enter a name.");
        return;
      }
      if (pin !== els.pinConfirmInput.value.trim()) {
        showLockError("Those PINs do not match.");
        return;
      }
      await setupFirstUser(name, pin);
      toast("Profile saved. This phone will stay unlocked.");
    } else {
      await unlockSelectedUser(pin);
    }
  } catch (error) {
    showLockError(error.message === "Choose a person first." ? error.message : "That PIN did not work.");
  } finally {
    els.lockSubmit.disabled = false;
  }
});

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

els.reviewForm.addEventListener("submit", async (event) => {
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
  resetReview();
  await persist();
  await render();
  toast("Meal saved");
});

els.mealList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  const id = button.getAttribute("data-delete");
  state.meals = state.meals.filter((meal) => meal.id !== id);
  await persist();
  await render();
  toast("Meal deleted");
});

els.targetSlider.addEventListener("input", async () => {
  state.targetCal = clampTarget(els.targetSlider.value);
  await render();
});

els.targetSlider.addEventListener("change", async () => {
  state.targetCal = clampTarget(els.targetSlider.value);
  await persist();
  await render();
});

els.settingsBtn.addEventListener("click", () => {
  renderApiKeySettings(false);
  refreshShareFields();
  els.newPinInput.value = "";
  els.newUserNameInput.value = "";
  els.newUserPinInput.value = "";
  renderUserLists();
  openSheet(els.settingsSheet);
});

els.replaceKeyBtn.addEventListener("click", () => {
  renderApiKeySettings(true);
  els.apiKeyInput.focus();
});

els.apiKeyInput.addEventListener("change", async () => {
  const typed = els.apiKeyInput.value.trim();
  if (!typed) return;
  rememberGeminiKey(typed);
  if (state.unlocked) await persist();
  renderApiKeySettings(false);
  toast("Gemini key saved");
});
els.closeSettingsBtn.addEventListener("click", () => closeSheet(els.settingsSheet));

els.settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const typed = els.apiKeyInput.value.trim();
  if (!typed && getApiKey()) {
    renderApiKeySettings(false);
    toast("Gemini key stays saved");
    return;
  }
  if (!typed) {
    toast("Paste a Gemini API key first");
    return;
  }
  rememberGeminiKey(typed);
  await persist();
  renderApiKeySettings(false);
  toast("Gemini key saved");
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
    rememberGeminiKey(key);
    await persist();
    renderApiKeySettings(false);
    toast("Gemini key works and is saved");
  } catch (error) {
    toast(error.message || "Could not test that key");
  } finally {
    els.testKeyBtn.disabled = false;
  }
});

els.addUserForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = cleanName(els.newUserNameInput.value);
  const pin = els.newUserPinInput.value.trim();
  if (!name) {
    toast("Enter a name for this person");
    return;
  }
  if (!PIN_PATTERN.test(pin)) {
    toast("Use 4 to 8 digits for their PIN");
    return;
  }
  if (readUsers().some((user) => user.name.toLowerCase() === name.toLowerCase())) {
    toast("That name is already used");
    return;
  }
  if (await pinInUse(pin)) {
    toast("Choose a different PIN for this person");
    return;
  }

  const vaultKey = await createVaultKey();
  const user = await makeUserRecord(name, pin, vaultKey);
  const users = readUsers();
  users.push(user);
  saveUsers(users);

  const previousUserId = state.userId;
  const previousVaultKey = state.vaultKey;
  const previousMeals = state.meals;
  const previousApiKey = state.apiKey;
  state.userId = user.id;
  state.vaultKey = vaultKey;
  state.meals = [];
  state.apiKey = previousApiKey || readStoredGeminiKey();
  await saveVault();
  state.userId = previousUserId;
  state.vaultKey = previousVaultKey;
  state.meals = previousMeals;
  state.apiKey = previousApiKey;

  els.newUserNameInput.value = "";
  els.newUserPinInput.value = "";
  renderUserLists();
  queueSync();
  toast(`${name} can now unlock with their PIN`);
});

els.changePinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const pin = els.newPinInput.value.trim();
  if (!PIN_PATTERN.test(pin)) {
    toast("Use 4 to 8 digits for the new PIN");
    return;
  }
  if (await pinInUse(pin, state.userId)) {
    toast("That PIN is already used by someone else");
    return;
  }
  const users = readUsers();
  const index = users.findIndex((user) => user.id === state.userId);
  if (index < 0) return;
  const updated = await makeUserRecord(users[index].name, pin, state.vaultKey);
  users[index] = { ...updated, id: users[index].id };
  saveUsers(users);
  rememberSession(state.userId, await exportVaultKey(state.vaultKey));
  els.newPinInput.value = "";
  toast("PIN updated");
});

els.switchUserBtn.addEventListener("click", () => {
  forgetSession();
  showLock(readUsers().length > 1 ? "pick" : "unlock");
  if (readUsers().length === 1) {
    state.selectedUserId = readUsers()[0].id;
    setLockMode("unlock");
  }
});

els.lockAppBtn.addEventListener("click", () => {
  forgetSession();
  showLock(readUsers().length > 1 ? "pick" : "unlock");
  if (readUsers().length === 1) {
    state.selectedUserId = readUsers()[0].id;
    setLockMode("unlock");
  }
  toast("App locked");
});

els.removeUserBtn.addEventListener("click", async () => {
  const users = readUsers();
  if (users.length < 2) return;
  const user = currentUser();
  if (!user || !confirm(`Remove ${user.name} and their meal log from this phone?`)) return;
  localStorage.removeItem(vaultKeyFor(user.id));
  saveUsers(users.filter((entry) => entry.id !== user.id));
  forgetSession();
  showLock("pick");
  toast("Person removed");
});

els.clearDataBtn.addEventListener("click", async () => {
  if (!confirm("Erase every saved meal for this person?")) return;
  state.meals = [];
  await persist();
  await render();
  toast("Meals erased");
});

function touchSyncMeta() {
  const meta = readJson(STORAGE_SYNC_META, {});
  meta.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_SYNC_META, JSON.stringify(meta));
}

function readSyncCreds() {
  return readJson(STORAGE_SYNC, null);
}

function saveSyncCreds(creds) {
  localStorage.setItem(STORAGE_SYNC, JSON.stringify(creds));
}

function parseSyncCode(value) {
  const raw = String(value || "").trim();
  const fromLink = raw.includes("#sync=") ? decodeURIComponent(raw.split("#sync=")[1] || "") : raw;
  const [id, key] = fromLink.split(".");
  if (!id || !key) return null;
  return { id: id.trim(), key: key.trim() };
}

function syncCodeFromCreds(creds) {
  return `${creds.id}.${creds.key}`;
}

function shareLinkFromCreds(creds) {
  return `${location.origin}${location.pathname}#sync=${encodeURIComponent(syncCodeFromCreds(creds))}`;
}

function setSyncStatus(message) {
  if (els.syncStatus) els.syncStatus.textContent = message;
}

function refreshShareFields() {
  const creds = readSyncCreds();
  if (!creds || !els.shareLinkInput) return;
  els.shareLinkInput.value = shareLinkFromCreds(creds);
}

async function householdCryptoKey(creds) {
  const salt = new TextEncoder().encode(creds.id.padEnd(16, "0").slice(0, 16));
  return derivePinKey(creds.key, salt);
}

function localHouseholdSnapshot() {
  const meta = readJson(STORAGE_SYNC_META, {});
  const vaults = {};
  for (const user of readUsers()) {
    const payload = readJson(vaultKeyFor(user.id), null);
    if (!payload) continue;
    vaults[user.id] = {
      updatedAt: meta.vaults?.[user.id] || meta.updatedAt || new Date().toISOString(),
      payload,
    };
  }
  return {
    v: 1,
    updatedAt: meta.updatedAt || new Date().toISOString(),
    users: readUsers(),
    vaults,
    geminiKey: readStoredGeminiKey(),
  };
}

function applyHouseholdSnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.users)) return;
  localStorage.setItem(STORAGE_USERS, JSON.stringify(snapshot.users));
  const meta = readJson(STORAGE_SYNC_META, { vaults: {} });
  meta.updatedAt = snapshot.updatedAt || meta.updatedAt;
  meta.vaults = meta.vaults || {};
  for (const [userId, vault] of Object.entries(snapshot.vaults || {})) {
    if (!vault?.payload) continue;
    localStorage.setItem(vaultKeyFor(userId), JSON.stringify(vault.payload));
    meta.vaults[userId] = vault.updatedAt || snapshot.updatedAt;
  }
  localStorage.setItem(STORAGE_SYNC_META, JSON.stringify(meta));
  if (snapshot.geminiKey) saveStoredGeminiKey(snapshot.geminiKey);
}

function mergeHousehold(localSnap, remoteSnap) {
  if (!remoteSnap) return localSnap;
  if (!localSnap?.users?.length) {
    return {
      ...remoteSnap,
      geminiKey: String(remoteSnap.geminiKey || localSnap?.geminiKey || readStoredGeminiKey()).trim(),
    };
  }

  const usersById = new Map();
  for (const user of [...(remoteSnap.users || []), ...(localSnap.users || [])]) {
    const existing = usersById.get(user.id);
    if (!existing || String(user.updatedAt || "") >= String(existing.updatedAt || "")) {
      usersById.set(user.id, user);
    }
  }

  const vaults = { ...(remoteSnap.vaults || {}) };
  for (const [userId, localVault] of Object.entries(localSnap.vaults || {})) {
    const remoteVault = vaults[userId];
    if (!remoteVault || String(localVault.updatedAt || "") >= String(remoteVault.updatedAt || "")) {
      vaults[userId] = localVault;
    }
  }

  const updatedAt =
    String(localSnap.updatedAt || "") >= String(remoteSnap.updatedAt || "")
      ? localSnap.updatedAt
      : remoteSnap.updatedAt;

  const localKey = String(localSnap.geminiKey || "").trim();
  const remoteKey = String(remoteSnap.geminiKey || "").trim();
  let geminiKey = localKey || remoteKey;
  if (localKey && remoteKey && localKey !== remoteKey) {
    geminiKey =
      String(localSnap.updatedAt || "") >= String(remoteSnap.updatedAt || "") ? localKey : remoteKey;
  }

  return {
    v: 1,
    updatedAt,
    users: [...usersById.values()],
    vaults,
    geminiKey,
  };
}

async function encryptHousehold(creds, snapshot) {
  const key = await householdCryptoKey(creds);
  return encryptJson(key, snapshot);
}

async function decryptHousehold(creds, payload) {
  const key = await householdCryptoKey(creds);
  return decryptJson(key, payload);
}

async function createHouseholdBin(snapshot) {
  const credsPreview = { id: "pending-household", key: bytesToB64(crypto.getRandomValues(new Uint8Array(18))) };
  const encrypted = await encryptHousehold(credsPreview, snapshot);
  const response = await fetch(SYNC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(encrypted),
  });
  const created = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(created.error || "Could not start sync.");
  const creds = { id: created.id, key: created.key };
  saveSyncCreds(creds);
  const finalEncrypted = await encryptHousehold(creds, snapshot);
  const put = await fetch(`${SYNC_URL}/${creds.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bin-Key": creds.key },
    body: JSON.stringify(finalEncrypted),
  });
  if (!put.ok) throw new Error("Could not save the first sync copy.");
  refreshShareFields();
  return creds;
}

async function downloadHousehold(creds) {
  const response = await fetch(`${SYNC_URL}/${creds.id}`, { cache: "no-store" });
  if (response.status === 404) throw new Error("That sync code was not found.");
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new Error("Could not download the synced log.");
  return decryptHousehold(creds, payload);
}

async function uploadHousehold(creds, snapshot) {
  const encrypted = await encryptHousehold(creds, snapshot);
  const body = JSON.stringify(encrypted);
  if (body.length > 95000) {
    throw new Error("The synced log is too large. Delete older meals and try again.");
  }
  const response = await fetch(`${SYNC_URL}/${creds.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bin-Key": creds.key },
    body,
  });
  if (response.status === 429) {
    syncState.retryAt = Date.now() + 60000;
    throw new Error("Sync is waiting a minute, then meals will upload.");
  }
  if (!response.ok) throw new Error("Could not upload the latest meals.");
}

function householdChanged(localSnap, remoteSnap) {
  if (!remoteSnap) return true;
  if (String(localSnap.geminiKey || "") !== String(remoteSnap.geminiKey || "")) return true;
  const localUsers = (localSnap.users || []).map((user) => user.id).sort().join(",");
  const remoteUsers = (remoteSnap.users || []).map((user) => user.id).sort().join(",");
  if (localUsers !== remoteUsers) return true;
  const ids = new Set([
    ...Object.keys(localSnap.vaults || {}),
    ...Object.keys(remoteSnap.vaults || {}),
  ]);
  for (const id of ids) {
    const localPayload = JSON.stringify(localSnap.vaults?.[id]?.payload || null);
    const remotePayload = JSON.stringify(remoteSnap.vaults?.[id]?.payload || null);
    if (localPayload !== remotePayload) return true;
  }
  return false;
}

async function ensureHousehold() {
  let creds = readSyncCreds();
  if (creds) return creds;
  if (!readUsers().length) return null;
  setSyncStatus("Starting sync for this household…");
  creds = await createHouseholdBin(localHouseholdSnapshot());
  setSyncStatus("Sync is on. Copy the share link to use another device.");
  return creds;
}

async function syncNow({ quiet = false } = {}) {
  if (syncState.running) {
    syncState.queued = true;
    return;
  }
  syncState.running = true;
  try {
    const joinedFromHash = parseSyncCode(new URLSearchParams(location.hash.replace(/^#/, "")).get("sync") || "");
    if (joinedFromHash && !readSyncCreds()) {
      saveSyncCreds(joinedFromHash);
    }

    let creds = readSyncCreds();
    if (!creds && readUsers().length) creds = await ensureHousehold();
    if (!creds) {
      setSyncStatus("Create a profile or join with a sync code to share this log across devices.");
      return;
    }

    if (!quiet) setSyncStatus("Syncing…");
    let remote = null;
    try {
      remote = await downloadHousehold(creds);
    } catch (error) {
      if (!readUsers().length) throw error;
    }

    const merged = mergeHousehold(localHouseholdSnapshot(), remote);
    applyHouseholdSnapshot(merged);
    const latest = localHouseholdSnapshot();
    if (householdChanged(latest, remote)) {
      if (syncState.retryAt && Date.now() < syncState.retryAt) {
        throw new Error("Sync is waiting a minute, then meals will upload.");
      }
      await uploadHousehold(creds, latest);
    }
    refreshShareFields();
    setSyncStatus(`Synced ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);

    if (state.unlocked && state.userId) {
      await loadVault();
      await render();
    } else if (readUsers().length && !els.lockScreen.hidden) {
      const users = readUsers();
      if (users.length > 1 && els.lockForm.dataset.mode !== "unlock") setLockMode("pick");
      else renderUserLists();
    }
  } catch (error) {
    setSyncStatus(error.message || "Sync failed. Meals are still saved on this device.");
    if (!quiet) toast(error.message || "Sync failed");
  } finally {
    syncState.running = false;
    if (syncState.queued) {
      syncState.queued = false;
      queueSync();
    }
  }
}

function queueSync() {
  clearTimeout(syncState.timer);
  syncState.timer = setTimeout(() => {
    syncNow({ quiet: true });
  }, 500);
}

async function joinWithCode(code) {
  const creds = parseSyncCode(code);
  if (!creds) throw new Error("That sync code does not look right.");
  setSyncStatus("Joining household…");
  const remote = await downloadHousehold(creds);
  saveSyncCreds(creds);
  applyHouseholdSnapshot(remote);
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  refreshShareFields();
  setSyncStatus("This device is synced.");
}

async function refreshAppIfNeeded() {
  try {
    const response = await fetch(`./version.json?ts=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    if (data.version && data.version !== APP_VERSION) location.reload();
  } catch {
    // Stay on the current version while offline.
  }
}

els.showJoinBtn.addEventListener("click", () => {
  els.joinForm.hidden = false;
  els.showJoinBtn.hidden = true;
  els.lockForm.hidden = true;
  els.userPick.hidden = true;
  els.syncCodeInput.focus();
});

els.cancelJoinBtn.addEventListener("click", () => {
  els.joinForm.hidden = true;
  els.showJoinBtn.hidden = false;
  const users = readUsers();
  if (!users.length) setLockMode("create");
  else if (users.length === 1) {
    state.selectedUserId = users[0].id;
    setLockMode("unlock");
  } else setLockMode("pick");
});

els.joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await joinWithCode(els.syncCodeInput.value);
    const users = readUsers();
    els.joinForm.hidden = true;
    els.showJoinBtn.hidden = false;
    if (!users.length) showLock("create");
    else if (users.length === 1) {
      state.selectedUserId = users[0].id;
      showLock("unlock");
    } else showLock("pick");
    toast("Phone log connected. Enter the same PIN.");
  } catch (error) {
    showLockError(error.message || "Could not join with that code.");
    toast(error.message || "Could not join with that code.");
  }
});

els.connectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await joinWithCode(els.connectCodeInput.value);
    els.connectCodeInput.value = "";
    forgetSession();
    const users = readUsers();
    if (!users.length) showLock("create");
    else if (users.length === 1) {
      state.selectedUserId = users[0].id;
      showLock("unlock");
    } else showLock("pick");
    toast("Phone log connected. Enter the same PIN.");
  } catch (error) {
    toast(error.message || "Could not connect to that phone log.");
  }
});

els.copyShareBtn.addEventListener("click", async () => {
  const creds = readSyncCreds() || (await ensureHousehold());
  if (!creds) {
    toast("Sync is not ready yet");
    return;
  }
  const link = shareLinkFromCreds(creds);
  els.shareLinkInput.value = link;
  try {
    await navigator.clipboard.writeText(link);
    toast("Share link copied");
  } catch {
    els.shareLinkInput.select();
    toast("Copy the share link from the box");
  }
});

els.syncNowBtn.addEventListener("click", () => {
  syncNow();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  refreshAppIfNeeded();
  syncNow({ quiet: true });
  if (state.unlocked) render();
});

window.addEventListener("pageshow", () => {
  refreshAppIfNeeded();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js?v=10", { updateViaCache: "none" }).then((registration) => {
      registration.update().catch(() => {});
    }).catch(() => {});
  });
}

async function boot() {
  await refreshAppIfNeeded();
  migrateLegacyAuth();

  const hashCode = new URLSearchParams(location.hash.replace(/^#/, "")).get("sync");
  if (hashCode) {
    try {
      await joinWithCode(hashCode);
    } catch (error) {
      toast(error.message || "Could not sync from that link");
    }
  } else {
    await syncNow({ quiet: true });
  }

  setInterval(() => {
    refreshAppIfNeeded();
    syncNow({ quiet: true });
  }, 20000);

  if (await unlockRemembered()) return;
  const users = readUsers();
  if (!users.length) {
    showLock("create");
    return;
  }
  if (users.length === 1) {
    state.selectedUserId = users[0].id;
    showLock("unlock");
    return;
  }
  showLock("pick");
}

boot();
