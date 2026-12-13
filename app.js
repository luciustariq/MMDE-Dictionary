// Start when the dictionary data is ready (works whether data loads before or after this script)
;(function (initApp) {
  if (window.dictionaryReady) initApp()
  else document.addEventListener("dictionary-ready", initApp, { once: true })
})(() => {

// ===== ELEMENTS =====
const input       = document.getElementById("search-input")
const clearBtn    = document.getElementById("clear-btn")
const results     = document.getElementById("search-results")
const resultCount = document.getElementById("result-count")
const pageHome    = document.getElementById("page-home")
const home        = document.getElementById("page-home")
const detail      = document.getElementById("page-detail")
const detailCard  = document.getElementById("detail-card")
const backBtn     = document.getElementById("back-btn")
const favBtn      = document.getElementById("fav-btn")
const speakBtn    = document.getElementById("speak-btn")
const shareBtn    = document.getElementById("share-btn")
const topbarTitle = document.getElementById("topbar-title")
const settingsBtn = document.getElementById("settings-btn")
const panel       = document.getElementById("settings-panel")
const overlay     = document.getElementById("overlay")
const hfBox       = document.getElementById("hf-box")
const hfContent   = document.getElementById("hf-content")
const hfTabsBar   = document.getElementById("hf-tabs-bar")
const wotdCard    = document.getElementById("wotd-card")
const randomBtn   = document.getElementById("random-btn")

// ===== STORAGE =====
const MAX_HISTORY = 10

function getHistory()    { try { return JSON.parse(localStorage.getItem("wt_history")    || "[]") } catch { return [] } }
function getFavourites() { try { return JSON.parse(localStorage.getItem("wt_favourites") || "[]") } catch { return [] } }

function addToHistory(word) {
  let h = getHistory().filter(w => w.id !== word.id)
  h.unshift({ id: word.id, german: word.german, article: word.article || "", meanings: word.meanings })
  if (h.length > MAX_HISTORY) h = h.slice(0, MAX_HISTORY)
  localStorage.setItem("wt_history", JSON.stringify(h))
}

function toggleFavourite(word) {
  let favs = getFavourites()
  const exists = favs.find(w => w.id === word.id)
  if (exists) favs = favs.filter(w => w.id !== word.id)
  else favs.unshift({ id: word.id, german: word.german, article: word.article || "", meanings: word.meanings })
  localStorage.setItem("wt_favourites", JSON.stringify(favs))
  updateStats()
  return !exists
}

function isFavourite(wordId) {
  return !!getFavourites().find(w => w.id === wordId)
}

// ===== STATS =====
function getStats() {
  try { return JSON.parse(localStorage.getItem("wt_stats") || "{}") } catch { return {} }
}

function updateStats() {
  const stats = getStats()
  const today = new Date().toISOString().slice(0, 10)
  if (!stats.lastDate) {
    stats.streak = 1
  } else if (stats.lastDate === today) {
    // same day — no streak change
  } else {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    stats.streak = stats.lastDate === yesterday ? (stats.streak || 1) + 1 : 1
  }
  stats.lastDate = today
  stats.saved = getFavourites().length
  localStorage.setItem("wt_stats", JSON.stringify(stats))
  renderStats()
}

function incrementLookup() {
  const stats = getStats()
  stats.total = (stats.total || 0) + 1
  localStorage.setItem("wt_stats", JSON.stringify(stats))
  updateStats()
}

function renderStats() {
  const el = document.getElementById("stats-display")
  if (!el) return
  const stats = getStats()
  el.innerHTML = `
    <div class="stat-item"><span class="stat-num">${stats.total || 0}</span><span class="stat-label">Looked up</span></div>
    <div class="stat-item"><span class="stat-num">${stats.saved || 0}</span><span class="stat-label">Saved</span></div>
    <div class="stat-item"><span class="stat-num">${stats.streak || 0}🔥</span><span class="stat-label">Day streak</span></div>
  `
}

updateStats()

// ===== H/F BOX =====
let activeTab = "history"

function clearActiveTab() {
  if (activeTab === "history") {
    localStorage.removeItem("wt_history")
  } else {
    localStorage.removeItem("wt_favourites")
    updateStats()
  }
  renderHFBox()
}

function renderHFBox() {
  const list = activeTab === "history" ? getHistory() : getFavourites()
  if (list.length === 0) {
    hfContent.innerHTML = `<div class="hf-empty">${activeTab === "history" ? "No recent words yet" : "No saved words yet"}</div>`
    return
  }
  // Clear pill first, then word chips
  hfContent.innerHTML = `
    <button class="hf-clear-pill" id="hf-clear-pill">🗑 Clear</button>
    ${list.map(w => `
      <div class="hf-chip" data-id="${w.id}">
        ${w.article ? `<span class="hf-article article-${w.article}">${w.article}</span>` : ""}
        <span class="hf-word">${w.german}</span>
      </div>
    `).join("")}
  `
  document.getElementById("hf-clear-pill").addEventListener("click", clearActiveTab)
  hfContent.querySelectorAll(".hf-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      const word = dictionary.find(w => w.id === chip.dataset.id)
      if (word) openDetail(word)
    })
  })
}

// Tab switching — stopPropagation so it doesn't trigger collapse
document.querySelectorAll(".hf-tab").forEach(tab => {
  tab.addEventListener("click", (e) => {
    e.stopPropagation()
    document.querySelectorAll(".hf-tab").forEach(t => t.classList.remove("active"))
    tab.classList.add("active")
    activeTab = tab.dataset.tab
    renderHFBox()
  })
})

// ===== HF BOX COLLAPSE =====
// Whole tab bar is the collapse toggle; tab buttons opt out via stopPropagation above
let hfCollapsed = false

function toggleHFCollapse() {
  hfCollapsed = !hfCollapsed
  hfBox.classList.toggle("hf-collapsed", hfCollapsed)
  localStorage.setItem("wt_hf_collapsed", hfCollapsed ? "1" : "0")
}

if (localStorage.getItem("wt_hf_collapsed") === "1") {
  hfCollapsed = true
  hfBox.classList.add("hf-collapsed")
}

if (hfTabsBar) {
  hfTabsBar.addEventListener("click", () => {
    // Guard: do nothing if the box is hidden (search active)
    if (hfBox.classList.contains("hf-hidden")) return
    toggleHFCollapse()
  })
}

renderHFBox()

// ===== WORD OF THE DAY =====
function renderWotd() {
  if (!wotdCard) return
  const dayIndex = Math.floor(Date.now() / 86400000) % dictionary.length
  const word = dictionary[dayIndex]
  const artClass = word.article ? `article-${word.article}` : ""
  wotdCard.innerHTML = `
    <div class="wotd-label">✨ Word of the Day</div>
    <div class="wotd-word">
      ${word.article ? `<span class="${artClass}">${word.article}</span> ` : ""}
      <strong>${word.german}</strong>
      ${word.cefr ? `<span class="cefr-badge cefr-${word.cefr}">${word.cefr}</span>` : ""}
    </div>
    <div class="wotd-meaning">${word.meanings ? word.meanings[0] : ""}</div>
  `
  wotdCard.addEventListener("click", () => openDetail(word))
}
renderWotd()

// ===== RANDOM WORD =====
if (randomBtn) {
  randomBtn.addEventListener("click", () => {
    const word = dictionary[Math.floor(Math.random() * dictionary.length)]
    openDetail(word)
  })
}

// ===== SAFE AREA / BRAND PADDING FALLBACK =====
function applySafeAreaFallback() {
  const vp = window.visualViewport
  if (!vp) return
  const topInset = Math.max(vp.offsetTop || 0, 0)
  const brand = document.getElementById("home-brand") || document.querySelector(".home-brand")
  if (brand) {
    const pad = Math.max(topInset + 16, 52)
    brand.style.paddingTop = pad + "px"
  }
}

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", applySafeAreaFallback)
  applySafeAreaFallback()
}

// ===== HF BOX / WOTD VISIBILITY =====
function updateHFVisibility() {
  const hasText = input.value.trim().length > 0
  hfBox.classList.toggle("hf-hidden", hasText)
  if (wotdCard) wotdCard.classList.toggle("hf-hidden", hasText)
}

// ===== FOCUS MODE =====
let resultsScrollY = 0
let isScrollingResults = false

input.addEventListener("focus", () => {
  pageHome.classList.add("search-focused")
})

results.addEventListener("touchstart", (e) => {
  resultsScrollY = e.touches[0].clientY
  isScrollingResults = false
}, { passive: true })

results.addEventListener("touchmove", (e) => {
  if (Math.abs(e.touches[0].clientY - resultsScrollY) > 6) isScrollingResults = true
}, { passive: true })

results.addEventListener("touchend", () => {
  setTimeout(() => { isScrollingResults = false }, 300)
}, { passive: true })

input.addEventListener("blur", () => {
  if (isScrollingResults) return
  setTimeout(() => {
    if (document.activeElement !== input && !isScrollingResults && !document.body.classList.contains("detail-active")) {
      pageHome.classList.remove("search-focused")
    }
  }, 200)
})

// ===== CLEAR BUTTON =====
clearBtn.addEventListener("click", () => {
  input.value = ""
  results.innerHTML = ""
  clearBtn.classList.remove("visible")
  if (resultCount) resultCount.textContent = ""
  updateHFVisibility()
  input.focus()
})

// ===== SEARCH =====
function triggerSearch() {
  const q = input.value.toLowerCase().trim()
  results.innerHTML = ""
  if (!q) {
    if (resultCount) resultCount.textContent = ""
    return
  }

  const scored = []
  dictionary.forEach(word => {
    const german   = (word.german   || "").toLowerCase()
    const english  = (word.english  || []).join(" ").toLowerCase()
    const meanings = (word.meanings || []).join(" ").toLowerCase()
    const aliases  = (word.aliases  || []).join(" ").toLowerCase()

    let score = 0
    if (german === q || (word.aliases || []).some(a => a.toLowerCase() === q)) score = 4
    else if (german.startsWith(q))                                           score = 3
    else if ((word.aliases || []).some(a => a.toLowerCase().startsWith(q))) score = 2
    else if (german.includes(q) || english.includes(q) ||
             meanings.includes(q) || aliases.includes(q))                   score = 1

    if (score > 0) scored.push({ word, score })
  })

  scored.sort((a, b) => b.score - a.score || a.word.german.localeCompare(b.word.german))

  if (resultCount) {
    resultCount.textContent = scored.length === 0 ? "No results" :
      scored.length === 1 ? "1 result" : `${scored.length} results`
  }

  scored.forEach(({ word }) => {
    const div = document.createElement("div")
    div.className = "result-item"
    const artClass = word.article ? `article-${word.article}` : ""
    div.innerHTML = `
      <span>
        ${word.article ? `<span class="result-article ${artClass}">${word.article}</span> ` : ""}
        ${word.german}
      </span>
      <span class="result-meaning">${word.meanings ? word.meanings[0] : ""}</span>
    `
    div.addEventListener("click", (e) => { e.stopPropagation(); openDetail(word) })
    results.appendChild(div)
  })
}

input.addEventListener("input", () => {
  const q = input.value.toLowerCase().trim()
  clearBtn.classList.toggle("visible", q.length > 0)
  updateHFVisibility()
  if (!q) {
    results.innerHTML = ""
    if (resultCount) resultCount.textContent = ""
    return
  }
  triggerSearch()
})

// ===== PRONUNCIATION (TTS) =====
function speakWord(text) {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const utt = new SpeechSynthesisUtterance(text)
  utt.lang = "de-DE"
  utt.rate = 0.9
  window.speechSynthesis.speak(utt)
}

// ===== SHARE =====
function shareWord(word) {
  const text = `${word.article ? word.article + " " : ""}${word.german} — ${word.meanings ? word.meanings[0] : ""}`
  if (navigator.share) {
    navigator.share({ title: "WortTrek", text })
  } else {
    navigator.clipboard.writeText(text).then(() => {
      if (shareBtn) { shareBtn.textContent = "✓"; setTimeout(() => shareBtn.textContent = "⎙", 1500) }
    }).catch(() => {})
  }
}

// ===== SWIPE BACK =====
let swipeStartX = 0
let swipeStartY = 0

detail.addEventListener("touchstart", (e) => {
  swipeStartX = e.touches[0].clientX
  swipeStartY = e.touches[0].clientY
}, { passive: true })

detail.addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - swipeStartX
  const dy = Math.abs(e.changedTouches[0].clientY - swipeStartY)
  if (swipeStartX < 60 && dx > 60 && dy < 80) goBack()
}, { passive: true })

// ===== DETAIL PAGE =====
let currentWord = null

function goBack() {
  detail.classList.remove("active")
  home.classList.add("active")
  document.body.classList.remove("detail-active")
  currentWord = null
}

function openDetail(word) {
  isScrollingResults = false
  document.body.classList.add("detail-active")
  pageHome.classList.remove("search-focused")
  home.classList.remove("active")
  detail.classList.add("active")
  detail.scrollTop = 0
  input.blur()
  currentWord = word

  incrementLookup()
  addToHistory(word)
  renderHFBox()

  topbarTitle.textContent = (word.article ? word.article + " " : "") + word.german
  favBtn.textContent = isFavourite(word.id) ? "♥" : "♡"
  favBtn.classList.toggle("fav-active", isFavourite(word.id))

  const cefrBadge = word.cefr ? `<span class="cefr-badge cefr-${word.cefr}">${word.cefr}</span>` : ""

  let tags = ""
  if (word.type === "verb" && word.forms?.preterite) {
    const isRegular = word.forms.preterite.endsWith("te") || word.forms.preterite.endsWith("ete")
    tags += isRegular ? `<span class="verb-tag regular">regular</span>` : `<span class="verb-tag irregular">irregular</span>`
  }
  if (word.separable) tags += `<span class="verb-tag separable">trennbar</span>`

  const artClass = word.article ? `article-${word.article}` : ""

  const erForm    = word.forms?.präsens?.er  ? `<div class="form-row"><span class="form-label">er/sie/es</span><span class="form-value">${word.forms.präsens.er}</span></div>` : ""
  const preterite = word.forms?.preterite    ? `<div class="form-row"><span class="form-label">Präteritum (ich/er)</span><span class="form-value">${word.forms.preterite}</span></div>` : ""
  const perfect   = word.forms?.perfect      ? `<div class="form-row perfekt-row"><span class="form-label">Perfekt ★</span><span class="form-value perfekt-val">${word.forms.perfect}</span></div>` : ""
  const k2        = word.forms?.konjunktiv2  ? `<div class="form-row"><span class="form-label">Konj. II</span><span class="form-value">${word.forms.konjunktiv2}</span></div>` : ""
  const k1        = word.forms?.konjunktiv1  ? `<div class="form-row"><span class="form-label">Konj. I</span><span class="form-value">${word.forms.konjunktiv1}</span></div>` : ""
  const infinitiv = word.type === "verb"     ? `<div class="form-row"><span class="form-label">Inf. mit zu</span><span class="form-value">zu ${word.german}</span></div>` : ""
  const imperative = word.forms?.imperative
    ? `<div class="form-row"><span class="form-label">Imperativ</span><span class="form-value">${
        [word.forms.imperative.du, word.forms.imperative.ihr, word.forms.imperative.sie]
          .filter(v => v && v !== "—").join(" · ")
      }</span></div>` : ""

  const verbFormsBlock = (erForm || preterite || perfect || k2 || k1 || infinitiv || imperative)
    ? `<div class="section forms-block"><div class="section-title">Formen</div>${erForm}${preterite}${perfect}${k2}${k1}${infinitiv}${imperative}</div>` : ""

  const adjForms = (word.type === "adjective" && (word.komparativ || word.superlativ))
    ? `<div class="section forms-block">
        <div class="section-title">Steigerung</div>
        <div class="form-row"><span class="form-label">Positiv</span><span class="form-value">${word.german}</span></div>
        ${word.komparativ ? `<div class="form-row"><span class="form-label">Komparativ</span><span class="form-value">${word.komparativ}</span></div>` : ""}
        ${word.superlativ ? `<div class="form-row perfekt-row"><span class="form-label">Superlativ</span><span class="form-value perfekt-val">${word.superlativ}</span></div>` : ""}
       </div>` : ""

  let usageNote = ""
  if (word.usage) {
    const caseMatch = word.usage.match(/^\[(\+\s?[A-Za-z+\s]+)\]/)
    let caseBadge = "", usageText = word.usage
    if (caseMatch) {
      caseBadge = `<span class="case-badge">${caseMatch[1].trim()}</span> `
      usageText = word.usage.replace(caseMatch[0], "").trim()
    }
    usageNote = `<div class="section usage-note"><span class="usage-icon">💡</span><span>${caseBadge}${usageText}</span></div>`
  }

  // Highlight target word in example sentences
  const highlight = (text, w) => {
    const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    return text.replace(new RegExp(`\\b(${escaped})\\b`, "gi"), '<mark class="example-highlight">$1</mark>')
  }

  detailCard.innerHTML = `
    <div class="word"><span class="article ${artClass}">${word.article || ""}</span>${word.german}${cefrBadge}</div>
    <div class="word-tags">${tags}</div>
    ${word.meanings ? word.meanings.map(m => `<div class="meaning">• ${m}</div>`).join("") : ""}
    ${word.english ? `<div class="english-line">${word.english.join(" · ")}</div>` : ""}
    ${word.plural ? `<div class="section"><div class="section-title">Plural</div><div class="form-value">${word.plural}</div></div>` : ""}
    ${verbFormsBlock}${adjForms}${usageNote}
    ${word.examples ? `<div class="section"><div class="section-title">Beispiel</div>${
      word.examples.map(e => `<div class="example">
        <div class="example-de">${highlight(e.de, word.german)}</div>
        <div class="example-mm">${e.mm}</div>
      </div>`).join("")
    }</div>` : ""}
  `
}

// ===== FAV BUTTON =====
favBtn.addEventListener("click", () => {
  if (!currentWord) return
  const nowFav = toggleFavourite(currentWord)
  favBtn.textContent = nowFav ? "♥" : "♡"
  favBtn.classList.toggle("fav-active", nowFav)
  renderHFBox()
})

// ===== SPEAK BUTTON =====
if (speakBtn) {
  speakBtn.addEventListener("click", () => {
    if (!currentWord) return
    speakWord(currentWord.german)
    speakBtn.classList.add("speaking")
    setTimeout(() => speakBtn.classList.remove("speaking"), 1200)
  })
}

// ===== SHARE BUTTON =====
if (shareBtn) {
  shareBtn.addEventListener("click", () => {
    if (currentWord) shareWord(currentWord)
  })
}

// ===== BACK BUTTON =====
backBtn.addEventListener("click", goBack)

// ===== SETTINGS =====
settingsBtn.addEventListener("click", () => { panel.classList.add("open"); overlay.classList.add("show") })
overlay.addEventListener("click", () => { panel.classList.remove("open"); overlay.classList.remove("show") })

// ===== THEME =====
const root = document.documentElement
const savedTheme = localStorage.getItem("theme") || "light"

function applyTheme(theme) {
  localStorage.setItem("theme", theme)
  if (theme === "system") root.setAttribute("data-theme", window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  else root.setAttribute("data-theme", theme)
}

applyTheme(savedTheme)
document.querySelectorAll(".theme-option").forEach(btn => btn.addEventListener("click", () => applyTheme(btn.dataset.theme)))
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (localStorage.getItem("theme") === "system") applyTheme("system") })

// ===== FONT SIZE =====
const savedSize = localStorage.getItem("wt_fontsize") || "medium"

function applyFontSize(size) {
  localStorage.setItem("wt_fontsize", size)
  root.setAttribute("data-fontsize", size)
  document.querySelectorAll(".font-size-btn").forEach(b => b.classList.toggle("active", b.dataset.size === size))
}

applyFontSize(savedSize)
document.querySelectorAll(".font-size-btn").forEach(btn => btn.addEventListener("click", () => applyFontSize(btn.dataset.size)))

})