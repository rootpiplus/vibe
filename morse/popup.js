const MORSE_MAP = {
  ".-": "A", "-...": "B", "-.-.": "C", "-..": "D", ".": "E",
  "..-.": "F", "--.": "G", "....": "H", "..": "I", ".---": "J",
  "-.-": "K", ".-..": "L", "--": "M", "-.": "N", "---": "O",
  ".--.": "P", "--.-": "Q", ".-.": "R", "...": "S", "-": "T",
  "..-": "U", "...-": "V", ".--": "W", "-..-": "X", "-.--": "Y",
  "--..": "Z", "-----": "0", ".----": "1", "..---": "2", "...--": "3",
  "....-": "4", ".....": "5", "-....": "6", "--...": "7", "---..": "8",
  "----.": "9", "----": " ", "/": " "
};

const TEXT_TO_MORSE = {};
Object.entries(MORSE_MAP).forEach(([morse, char]) => {
  TEXT_TO_MORSE[char] = morse;
});

let currentSequence = "";
let resultText = "";
let tapStartTime = 0;
let autoConvertTimer = null;
let TAP_THRESHOLD = 150; 
let AUTO_CONVERT_TIMEOUT = 1000;
let IS_SOUND_ENABLED = false;
let SOUND_TYPE = 'sine';
let IS_UPPERCASE = false;
let customAudioBuffer = null; 

let audioCtx = null;

function playBeep(duration) {
  if (!IS_SOUND_ENABLED) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  if (SOUND_TYPE === 'custom' && customAudioBuffer) {
    const source = audioCtx.createBufferSource();
    const gainNode = audioCtx.createGain();
    source.buffer = customAudioBuffer;
    gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    source.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    source.start();
    source.stop(audioCtx.currentTime + duration);
  } else if (SOUND_TYPE !== 'custom') {
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = SOUND_TYPE;
    oscillator.frequency.setValueAtTime(600, audioCtx.currentTime); 
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + duration);
  }
}

const morseSeqEl = document.getElementById('morse-seq');
const resultTextEl = document.getElementById('result-text');
const dotBtn = document.getElementById('dot-btn');
const dashBtn = document.getElementById('dash-btn');
const tapBtn = document.getElementById('tap-btn');
const spaceBtn = document.getElementById('space-btn');
const wordSpaceBtn = document.getElementById('word-space-btn');
const backspaceBtn = document.getElementById('backspace-btn');
const clearBtn = document.getElementById('clear-btn');
const copyBtn = document.getElementById('copy-btn');
const convertSelectionBtn = document.getElementById('convert-selection-btn');
const injectBtn = document.getElementById('inject-btn');
const modeRadios = document.getElementsByName('mode');
const buttonArea = document.getElementById('button-mode-area');
const tapArea = document.getElementById('tap-mode-area');

const settingsBtn = document.getElementById('settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const settingsOverlay = document.getElementById('settings-overlay');
const thresholdRange = document.getElementById('threshold-range');
const thresholdValEl = document.getElementById('threshold-val');
const timeoutRange = document.getElementById('timeout-range');
const timeoutValEl = document.getElementById('timeout-val');
const darkModeToggle = document.getElementById('dark-mode-toggle');
const soundToggle = document.getElementById('sound-toggle');
const soundTypeSelect = document.getElementById('sound-type');
const uppercaseToggle = document.getElementById('uppercase-toggle');

const customFileContainer = document.getElementById('custom-file-container');
const uploadBtn = document.getElementById('upload-btn');
const soundFileInput = document.getElementById('sound-file-input');
const fileNameEl = document.getElementById('file-name');

const dictBtn = document.getElementById('dict-btn');
const closeDictBtn = document.getElementById('close-dict-btn');
const dictOverlay = document.getElementById('dictionary-overlay');
const dictGrid = document.getElementById('dict-grid');

async function initSettings() {
  const data = await chrome.storage.local.get(['tapThreshold', 'autoConvertTimeout', 'darkMode', 'soundEnabled', 'soundType', 'isUppercase', 'customSoundBase64', 'customSoundName']);
  if (data.tapThreshold) { TAP_THRESHOLD = data.tapThreshold; thresholdRange.value = TAP_THRESHOLD; thresholdValEl.textContent = TAP_THRESHOLD; }
  if (data.autoConvertTimeout) { AUTO_CONVERT_TIMEOUT = data.autoConvertTimeout; timeoutRange.value = AUTO_CONVERT_TIMEOUT; timeoutValEl.textContent = AUTO_CONVERT_TIMEOUT; }
  if (data.darkMode) { document.body.classList.add('dark-mode'); darkModeToggle.checked = true; }
  if (data.soundEnabled !== undefined) { IS_SOUND_ENABLED = data.soundEnabled; soundToggle.checked = IS_SOUND_ENABLED; }
  if (data.soundType) { SOUND_TYPE = data.soundType; soundTypeSelect.value = SOUND_TYPE; if (SOUND_TYPE === 'custom') customFileContainer.classList.remove('hidden'); }
  if (data.isUppercase !== undefined) { IS_UPPERCASE = data.isUppercase; uppercaseToggle.checked = IS_UPPERCASE; }
  if (data.customSoundBase64) { loadCustomSoundFromBase64(data.customSoundBase64); fileNameEl.textContent = data.customSoundName || "Custom sound ready"; }
}
initSettings();

async function loadCustomSoundFromBase64(base64) {
  const binaryString = window.atob(base64.split(',')[1]);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) { bytes[i] = binaryString.charCodeAt(i); }
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  try { customAudioBuffer = await audioCtx.decodeAudioData(bytes.buffer); } catch (err) { console.error("Failed to decode sound:", err); }
}

settingsBtn.addEventListener('click', () => settingsOverlay.classList.remove('hidden'));
closeSettingsBtn.addEventListener('click', () => settingsOverlay.classList.add('hidden'));

thresholdRange.addEventListener('input', async (e) => { const newVal = parseInt(e.target.value); TAP_THRESHOLD = newVal; thresholdValEl.textContent = newVal; await chrome.storage.local.set({ tapThreshold: newVal }); });
timeoutRange.addEventListener('input', async (e) => { const newVal = parseInt(e.target.value); AUTO_CONVERT_TIMEOUT = newVal; timeoutValEl.textContent = newVal; await chrome.storage.local.set({ autoConvertTimeout: newVal }); });
darkModeToggle.addEventListener('change', async (e) => { const isDark = e.target.checked; document.body.classList.toggle('dark-mode', isDark); await chrome.storage.local.set({ darkMode: isDark }); });
soundToggle.addEventListener('change', async (e) => { IS_SOUND_ENABLED = e.target.checked; await chrome.storage.local.set({ soundEnabled: IS_SOUND_ENABLED }); if (IS_SOUND_ENABLED) playBeep(0.1); });
soundTypeSelect.addEventListener('change', async (e) => { SOUND_TYPE = e.target.value; customFileContainer.classList.toggle('hidden', SOUND_TYPE !== 'custom'); await chrome.storage.local.set({ soundType: SOUND_TYPE }); playBeep(0.1); });
uploadBtn.addEventListener('click', () => soundFileInput.click());
soundFileInput.addEventListener('change', (e) => {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = async (event) => { const base64 = event.target.result; fileNameEl.textContent = file.name; await chrome.storage.local.set({ customSoundBase64: base64, customSoundName: file.name }); await loadCustomSoundFromBase64(base64); playBeep(0.1); };
  reader.readAsDataURL(file);
});

function resetAutoConvertTimer() {
  if (autoConvertTimer) clearTimeout(autoConvertTimer);
  const currentMode = document.querySelector('input[name="mode"]:checked').value;
  if (currentMode === 'tap' && currentSequence !== "") { autoConvertTimer = setTimeout(() => convertCurrent(), AUTO_CONVERT_TIMEOUT); }
}

window.addEventListener('click', (e) => { if (e.target === dictOverlay) dictOverlay.classList.add('hidden'); if (e.target === settingsOverlay) settingsOverlay.classList.add('hidden'); });

function populateDictionary() {
  dictGrid.innerHTML = "";
  const sortedEntries = Object.entries(MORSE_MAP).filter(([m]) => m !== "/").sort((a, b) => a[1].localeCompare(b[1]));
  sortedEntries.forEach(([morse, char]) => {
    const item = document.createElement('div');
    item.className = 'dict-item';
    item.innerHTML = `<span class="dict-char">${char}</span><span class="dict-morse">${morse}</span>`;
    dictGrid.appendChild(item);
  });
}

dictBtn.addEventListener('click', () => { populateDictionary(); dictOverlay.classList.remove('hidden'); });
closeDictBtn.addEventListener('click', () => dictOverlay.classList.add('hidden'));

function updateDisplay() {
  morseSeqEl.textContent = currentSequence || "\u00A0";
  resultTextEl.textContent = resultText || "Your message will appear here...";
}

function addDot() { currentSequence += "."; updateDisplay(); playBeep(0.1); resetAutoConvertTimer(); }
function addDash() { currentSequence += "-"; updateDisplay(); playBeep(0.3); resetAutoConvertTimer(); }

function convertCurrent() {
  if (currentSequence === "") return;
  if (autoConvertTimer) clearTimeout(autoConvertTimer); 
  let char = MORSE_MAP[currentSequence] || "?";
  if (char !== " " && char !== "?") char = IS_UPPERCASE ? char.toUpperCase() : char.toLowerCase();
  resultText += char;
  currentSequence = "";
  updateDisplay();
}

function addWordSpace() { convertCurrent(); if (resultText !== "" && !resultText.endsWith(" ")) resultText += " "; updateDisplay(); }

backspaceBtn.addEventListener('click', () => {
  if (currentSequence.length > 0) { currentSequence = currentSequence.slice(0, -1); resetAutoConvertTimer(); }
  else if (resultText.length > 0) { resultText = resultText.slice(0, -1); }
  updateDisplay();
});

copyBtn.addEventListener('click', async () => {
  convertCurrent(); if (resultText === "") return;
  try {
    await navigator.clipboard.writeText(resultText);
    const originalText = copyBtn.innerText;
    copyBtn.innerText = "Copied!"; copyBtn.style.backgroundColor = "#48bb78"; copyBtn.style.color = "white";
    setTimeout(() => { copyBtn.innerText = originalText; copyBtn.style.backgroundColor = ""; copyBtn.style.color = ""; }, 1500);
  } catch (err) { console.error("Failed to copy:", err); }
});

convertSelectionBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { action: "getSelection" });
    if (response && response.text) {
      const sourceText = response.text.toUpperCase();
      let morseResult = "";
      for (const char of sourceText) { if (TEXT_TO_MORSE[char]) morseResult += TEXT_TO_MORSE[char] + " "; else if (char === " " || char === "\n") morseResult += "/ "; }
      if (morseResult) {
        await navigator.clipboard.writeText(morseResult.trim());
        const originalText = convertSelectionBtn.innerText;
        convertSelectionBtn.innerText = "Morse Copied!"; convertSelectionBtn.style.backgroundColor = "#48bb78"; convertSelectionBtn.style.color = "white";
        setTimeout(() => { convertSelectionBtn.innerText = originalText; convertSelectionBtn.style.backgroundColor = ""; convertSelectionBtn.style.color = ""; }, 2000);
      } else { alert("No translatable characters found in selection."); }
    } else { alert("Please select some text on the page first!"); }
  } catch (err) { console.error("Failed to get selection:", err); alert("Make sure to refresh the page after installing the extension!"); }
});

uppercaseToggle.addEventListener('change', async (e) => { IS_UPPERCASE = e.target.checked; await chrome.storage.local.set({ isUppercase: IS_UPPERCASE }); resultText = IS_UPPERCASE ? resultText.toUpperCase() : resultText.toLowerCase(); updateDisplay(); });

modeRadios.forEach(radio => {
  radio.addEventListener('change', (e) => {
    if (autoConvertTimer) clearTimeout(autoConvertTimer);
    buttonArea.classList.toggle('hidden', e.target.value !== 'buttons');
    tapArea.classList.toggle('hidden', e.target.value !== 'tap');
  });
});

dotBtn.addEventListener('click', addDot);
dashBtn.addEventListener('click', addDash);
spaceBtn.addEventListener('click', convertCurrent);
wordSpaceBtn.addEventListener('click', addWordSpace);

clearBtn.addEventListener('click', async () => {
  currentSequence = ""; resultText = "";
  await chrome.storage.local.set({ pendingMorseText: "", isWaitingForInput: false });
  injectBtn.innerText = "Insert to Page"; injectBtn.style.backgroundColor = ""; injectBtn.style.color = "";
  updateDisplay();
});

tapBtn.addEventListener('mousedown', (e) => { tapStartTime = Date.now(); e.preventDefault(); });
tapBtn.addEventListener('mouseup', (e) => { const duration = Date.now() - tapStartTime; if (duration < TAP_THRESHOLD) addDot(); else addDash(); e.preventDefault(); });

chrome.runtime.onMessage.addListener((message) => { if (message.action === "injectionComplete") { injectBtn.innerText = "Insert to Page"; injectBtn.style.backgroundColor = ""; injectBtn.style.color = ""; resultText = ""; updateDisplay(); } });

injectBtn.addEventListener('click', async () => {
  convertCurrent(); if (resultText === "") { alert("Please enter some text first!"); return; }
  await chrome.storage.local.set({ pendingMorseText: resultText, isWaitingForInput: true });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) { chrome.tabs.sendMessage(tab.id, { action: "tryImmediateInjection", text: resultText }).catch(err => console.log("Immediate injection not possible")); }
  injectBtn.innerText = "Click an input on the page!";
  injectBtn.style.backgroundColor = "#ffcc00"; injectBtn.style.color = "#333";
  resultTextEl.textContent = "Stored! Now click an input field on the page.";
});
