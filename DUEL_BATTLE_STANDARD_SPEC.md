# 國小數學互動遊戲：雙人對決模式標準化規範手冊
## (Dual Duel Battle Standard Specification for Elementary Math Web Games)

> **版本**：v4.1.0（課堂標準實裝版）  
> **制定日期**：2026-11-03  
> **維護者**：AI 數位互動教具架構小組  
> **適用專案**：國小二至六年級數學單元（分數、小數、整數運算、幾何、時間等）HTML5/JS 互動遊戲

---

## 壹、 核心教育心理學與設計哲學

### 1. 課堂痛點：消解「盲搶迷思」
在以往的課堂平板雙人對戰中，常出現以下三大問題：
1. **未看題先盲搶**：出題瞬間若能直接點擊，學生會反射性瘋狂狂按搶答鍵，完全忽略題目的數學意義。
2. **手速快霸佔賽場**：反應快或手速快的學童壟斷作答，思維穩健型或需要計算時間的學童失去信心與參與意願。
3. **無思考緩衝期**：缺乏共同讀題時間，導致搶答淪為比手指點擊速度，而非數學理解與運算能力。

### 2. 黃金標準三部曲（The 3-Step Battle Standard）
為建立公平、冷靜且兼具競技樂趣的課堂機制，所有雙人對決模式**強制遵循標準三部曲**：
1. **3.0 秒讀題思考緩衝期（Thinking Phase）**：
   - 題目出現時，畫面上方顯示倒數計時與平滑推進的進度條（`⏳ 仔細看題思考中... 3.0 秒後開放作答！`）。
   - 雙方面板進入灰階冷卻鎖定（`.cooling`）。
   - 此期間任何點擊或按鍵皆被攔截（防偷跑機制），並觸發面板震動警示（`.shake-warn`）與阻擋音效。
2. **開搶提示音與開放競速（Buzzer Open & Race Phase）**：
   - 3.0 秒倒數歸零，播放清脆的 Web Audio 大三和弦三連音（`playBuzzerOpen()`）。
   - 狀態列切換為金色高亮（`⚡ 競速開始！快動手計算並提交配方！`），雙方面板同時解鎖。
3. **率先答對獲勝（First-Correct-Wins）**：
   - 最先計算正確並按下「提交」者，奪得該回合積分（+1 🧁）。
   - 一方答對後該回合立即結算，並準備進入下一題；答錯者則提供輕量級迷思指引並可再次嘗試或由對手爭奪。
   - 率先累積達到目標題數（如 5/10/15 題）者贏得最終勝利！

---

## 貳、 官方正式賽制文案標準

任何專案在呈現說明文字時，必須在以下三大入口提供一致且精準的文案：

### 入口一：首頁「📖 遊戲秘笈／玩法說明」彈窗
在「雙人對決賽制」小節中，**必須精確包含以下三條**：
```html
<h3>⚔️ 雙人對決賽制</h3>
<ul>
  <li><strong>3 秒讀題思考</strong>：每回合出題時有 3 秒讀題倒數緩衝（防偷跑鎖定），讓雙方專注審題、公平起跑！</li>
  <li><strong>極速搶答爭奪</strong>：倒數結束響起開搶提示音後開放作答，雙方使用專屬數字小鍵盤快速計算配方！</li>
  <li><strong>率先答對獲勝</strong>：最先算對並成功提交配方的烘焙師奪得該回合蛋糕（+1 🧁），率先達到目標數量（如 5 個）者贏得最終勝利！</li>
</ul>
```

### 入口二：對決設定畫面（Setup Screen）
在選擇賽制與題數設定區塊下方，**務必加入精緻規則小標籤**，讓學童進入前一目了然：
```html
<div class="duel-special-rules">
  <div class="rule-tag">⏳ <strong>3 秒讀題思考</strong>：每回合出題先進行 3 秒讀題倒數緩衝（防偷跑鎖定），讓雙方專注審題、公平起跑！</div>
  <div class="rule-tag">⚡ <strong>極速搶答爭奪</strong>：開搶提示音響起後立即開放作答，最先算對並提交配方者得分（+1 🧁）！</div>
  <div class="rule-tag">🏆 <strong>率先達標獲勝</strong>：率先烘焙出指定數量甜點（如 5 個）的烘焙師贏得最終勝利！</div>
</div>
```

### 入口三：對戰進行中頂部狀態指示列
- **思考階段（前 3.0 秒）**：
  `⏳ 仔細看題思考中... <strong id="battle-status-timer">3.0</strong> 秒後開放作答！`
- **偷跑警告（思考期被按擊）**：
  `⏳ 請先讀題思考喔！倒數結束後才開放作答！`（觸發面板左右晃動）
- **開搶瞬間**：
  `⚡ <strong>競速開始！</strong>快動手計算並提交配方！`
- **得分瞬間**：
  `🎉 <strong>紅方烘焙師 搶先烘焙成功！+1 🧁</strong>`

---

## 參、 標準介面佈局與 DOM 結構（HTML）

請確保專案的對決遊戲畫面（`#duel-screen`）包含以下核心結構：

```html
<!-- ==================== 對決頂部資訊列 ==================== -->
<div class="duel-top-bar">
  <button class="btn-back-small" onclick="gameEngine.switchScreen('home')">放棄對決</button>
  <div class="duel-title-center" id="duel-title-display">🍰 雙人烘焙對決賽 (同步回合爭奪制) 🍰</div>
  <div class="duel-limit-info">目標：烘焙出 <span id="duel-target-score">5</span> 個甜點</div>
</div>

<!-- ==================== 對戰讀題思考與狀態列 ==================== -->
<div id="battle-status-bar" class="battle-status-bar">
  <div class="battle-status-main">
    <span class="battle-status-icon" id="battle-status-icon">⏳</span>
    <span class="battle-status-text" id="battle-status-text">仔細看題思考中... <strong id="battle-status-timer">3.0</strong> 秒後開放作答！</span>
  </div>
  <div class="battle-status-progress">
    <div class="battle-status-progress-fill" id="battle-status-progress-fill"></div>
  </div>
</div>

<!-- ==================== 左右對抗雙工作區 ==================== -->
<div class="duel-workspace-grid">
  <!-- 玩家 1 (左側 / 紅方) -->
  <div id="player1-panel" class="player-panel glass-panel player1-theme">
    <div class="player-header">
      <span class="player-avatar">👨‍🍳 紅方烘焙師</span>
      <div class="player-score-container">已烘焙：<span id="p1-score-stars"></span> (<span id="p1-score-num">0</span>)</div>
    </div>
    <hr class="player-divider">
    <div class="player-gameplay">
      <div class="duel-question-box">
        <button class="btn-sound-small" onclick="duelEngine.speakPlayerQuestion(1)">🔊 讀題</button>
        <div id="p1-question-text" class="duel-q-text">載入中...</div>
      </div>
      <div id="p1-visual-area" class="duel-visual-area"></div>
      <div class="duel-input-area">
        <div id="p1-inputs" class="inputs-container small-inputs"></div>
        <button id="p1-submit-btn" class="btn-primary-small" onclick="duelEngine.submitPlayerAnswer(1)">提交配方</button>
      </div>
      <div id="p1-feedback" class="duel-feedback hidden"></div>
      <div id="p1-pill-feedback" class="duel-pill-feedback hidden"></div>
    </div>
  </div>

  <!-- 玩家 2 (右側 / 藍方) -->
  <div id="player2-panel" class="player-panel glass-panel player2-theme">
    <div class="player-header">
      <span class="player-avatar">👩‍🍳 藍方烘焙師</span>
      <div class="player-score-container">已烘焙：<span id="p2-score-stars"></span> (<span id="p2-score-num">0</span>)</div>
    </div>
    <hr class="player-divider">
    <div class="player-gameplay">
      <div class="duel-question-box">
        <button class="btn-sound-small" onclick="duelEngine.speakPlayerQuestion(2)">🔊 讀題</button>
        <div id="p2-question-text" class="duel-q-text">載入中...</div>
      </div>
      <div id="p2-visual-area" class="duel-visual-area"></div>
      <div class="duel-input-area">
        <div id="p2-inputs" class="inputs-container small-inputs"></div>
        <button id="p2-submit-btn" class="btn-primary-small" onclick="duelEngine.submitPlayerAnswer(2)">提交配方</button>
      </div>
      <div id="p2-feedback" class="duel-feedback hidden"></div>
      <div id="p2-pill-feedback" class="duel-pill-feedback hidden"></div>
    </div>
  </div>
</div>
```

---

## 肆、 標準樣式庫（CSS）

所有專案皆需包含下列防偷跑與狀態指示列樣式（字型大小全域強制符合 $\ge 12\text{pt}$ / $16\text{px}$ 規範）：

```css
/* ==================== 對戰狀態指示列 ==================== */
.battle-status-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  padding: 10px 24px;
  border-radius: 50px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
  font-size: 1.15rem; /* 大於 12pt */
  font-weight: 700;
  color: #fff;
  margin: 10px auto 16px auto;
  max-width: 600px;
  width: 90%;
  transition: all 0.3s ease;
}

.battle-status-bar.ready {
  background: rgba(255, 183, 3, 0.25);
  border-color: #ffb703;
  color: #ffd166;
  box-shadow: 0 0 20px rgba(255, 183, 3, 0.4);
}

.battle-status-main {
  display: flex;
  align-items: center;
  gap: 10px;
}

.battle-status-progress {
  width: 100%;
  max-width: 400px;
  height: 6px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
  overflow: hidden;
}

.battle-status-progress-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, #ffb703, #fb8500);
  border-radius: 3px;
  transition: width 0.1s linear;
}

/* ==================== 思考期冷卻鎖定與防偷跑 ==================== */
.player-panel.cooling {
  position: relative;
  filter: grayscale(0.2) opacity(0.85);
  pointer-events: auto; /* 保持監聽 pointerdown 攔截偷按 */
  user-select: none;
}

.player-panel.cooling::after {
  content: "⏳ 思考時間・鎖定中";
  position: absolute;
  top: 10px;
  right: 15px;
  background: rgba(0, 0, 0, 0.6);
  color: #ffd166;
  font-size: 0.9rem;
  padding: 4px 10px;
  border-radius: 12px;
  pointer-events: none;
  border: 1px solid rgba(255, 209, 102, 0.4);
}

/* 偷按防禦左右晃動警示 */
@keyframes battleShake {
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-8px); }
  40%, 80% { transform: translateX(8px); }
}

.player-panel.shake-warn {
  animation: battleShake 0.4s ease-in-out;
  border-color: #ef476f !important;
  box-shadow: 0 0 20px rgba(239, 71, 111, 0.6) !important;
}

/* 平板人體工學虛擬小鍵盤 */
.duel-keypad {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
  margin-top: 10px;
  width: 100%;
  max-width: 320px;
}

.duel-key-btn {
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #fff;
  font-size: 1.15rem;
  font-weight: 700;
  padding: 8px 0;
  border-radius: 8px;
  cursor: pointer;
  touch-action: manipulation;
  transition: background 0.1s, transform 0.1s;
}

.duel-key-btn:active {
  transform: scale(0.95);
  background: rgba(255, 183, 3, 0.4);
}

.duel-key-btn.key-clear {
  grid-column: span 2;
  background: rgba(239, 71, 111, 0.25);
  border-color: #ef476f;
  color: #ffb4a2;
}
```

---

## 伍、 標準 JavaScript 模組（邏輯與音效）

### 1. Web Audio 原生振盪器音效（零外鏈相依）
直接整合在專案的 `AudioSynth` 或 `SoundEffects` 物件中：

```javascript
// 清脆開搶「叮咚」三連音（C5, E5, G5 大三和弦）
playBuzzerOpen() {
  if (!this.ctx) return;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, i) => {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    const startTime = this.ctx.currentTime + i * 0.08;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.2, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);
    osc.start(startTime);
    osc.stop(startTime + 0.35);
  });
},

// 思考期偷按阻擋輕音（220Hz 降調短音）
playSoftClick() {
  if (!this.ctx) return;
  const osc = this.ctx.createOscillator();
  const gain = this.ctx.createGain();
  osc.connect(gain);
  gain.connect(this.ctx.destination);
  osc.frequency.setValueAtTime(220, this.ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(110, this.ctx.currentTime + 0.08);
  gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
  osc.start(this.ctx.currentTime);
  osc.stop(this.ctx.currentTime + 0.08);
}
```

---

### 2. 對決引擎核心狀態與計時器（`duelEngine`）

```javascript
const duelEngine = {
  winLimit: 5,
  p1Score: 0,
  p2Score: 0,
  duelMode: 'round', // 'round' (同步回合爭奪制・推薦)
  isBattleThinkingPhase: false,
  battleThinkingTimer: null,

  init() {
    // 綁定思考期防偷跑點擊攔截器 (Capture 模式)
    [1, 2].forEach(pNum => {
      const panel = document.getElementById(`player${pNum}-panel`);
      if (!panel) return;
      panel.addEventListener('pointerdown', (e) => {
        if (this.isBattleThinkingPhase) {
          if (e.target.closest('.duel-input-area, .btn-primary-small, .btn-choice, .duel-cell, .duel-key-btn, input')) {
            e.preventDefault();
            e.stopPropagation();
            AudioSynth.playSoftClick();
            this.triggerBattleSideShake(pNum);
          }
        }
      }, true);
    });
  },

  clearBattleThinkingTimer() {
    if (this.battleThinkingTimer) {
      clearInterval(this.battleThinkingTimer);
      this.battleThinkingTimer = null;
    }
  },

  // 啟動 3.0 秒讀題思考緩衝倒數
  startBattleThinkingCountdown(durationSec = 3.0) {
    this.clearBattleThinkingTimer();
    this.isBattleThinkingPhase = true;

    const p1Panel = document.getElementById('player1-panel');
    const p2Panel = document.getElementById('player2-panel');
    if (p1Panel) p1Panel.classList.add('cooling');
    if (p2Panel) p2Panel.classList.add('cooling');

    const statusBar = document.getElementById('battle-status-bar');
    const statusText = document.getElementById('battle-status-text');
    const progressFill = document.getElementById('battle-status-progress-fill');

    if (statusBar) {
      statusBar.classList.remove('ready');
      if (statusText) statusText.innerHTML = `仔細看題思考中... <strong id="battle-status-timer">${durationSec.toFixed(1)}</strong> 秒後開放作答！`;
      if (progressFill) {
        progressFill.style.transition = 'none';
        progressFill.style.width = '0%';
      }
    }

    const totalMs = durationSec * 1000;
    const intervalMs = 100;
    let elapsedMs = 0;

    this.battleThinkingTimer = setInterval(() => {
      elapsedMs += intervalMs;
      const remainingSec = Math.max(0, (totalMs - elapsedMs) / 1000);
      const percent = Math.min(100, (elapsedMs / totalMs) * 100);

      const timerEl = document.getElementById('battle-status-timer');
      if (timerEl) timerEl.textContent = remainingSec.toFixed(1);
      if (progressFill) {
        progressFill.style.transition = 'width 0.1s linear';
        progressFill.style.width = `${percent}%`;
      }

      if (elapsedMs >= totalMs) {
        this.clearBattleThinkingTimer();
        this.onBattleThinkingComplete();
      }
    }, intervalMs);
  },

  // 思考完畢：解鎖並開搶
  onBattleThinkingComplete() {
    this.clearBattleThinkingTimer();
    this.isBattleThinkingPhase = false;

    AudioSynth.playBuzzerOpen(); // 響起開搶三連音

    const p1Panel = document.getElementById('player1-panel');
    const p2Panel = document.getElementById('player2-panel');
    if (p1Panel) p1Panel.classList.remove('cooling');
    if (p2Panel) p2Panel.classList.remove('cooling');

    const statusBar = document.getElementById('battle-status-bar');
    const statusText = document.getElementById('battle-status-text');
    if (statusBar) {
      statusBar.classList.add('ready');
      if (statusText) statusText.innerHTML = '⚡ <strong>競速開始！</strong>快動手計算並提交配方！';
    }
  },

  // 偷按震動警示與回饋文字
  triggerBattleSideShake(playerNum) {
    const panel = document.getElementById(`player${playerNum}-panel`);
    if (panel) {
      panel.classList.remove('shake-warn');
      void panel.offsetWidth; // 強制重繪觸發動畫
      panel.classList.add('shake-warn');
    }
    const feedbackEl = document.getElementById(`p${playerNum}-feedback`);
    if (feedbackEl) {
      feedbackEl.classList.remove('hidden', 'correct');
      feedbackEl.className = 'duel-feedback incorrect';
      feedbackEl.innerText = "⏳ 請先讀題思考喔！倒數結束後才開放作答！";
      setTimeout(() => {
        if (this.isBattleThinkingPhase && feedbackEl.innerText.includes("請先讀題思考")) {
          feedbackEl.classList.add('hidden');
        }
      }, 1500);
    }
  },

  // 答題提交與計分
  submitPlayerAnswer(playerNum) {
    if (this.isBattleThinkingPhase) {
      AudioSynth.playSoftClick();
      this.triggerBattleSideShake(playerNum);
      return;
    }

    // 依年級題型判定 isCorrect
    const isCorrect = this.checkAnswer(playerNum);

    if (isCorrect) {
      AudioSynth.play('correct');
      if (playerNum === 1) this.p1Score++;
      else this.p2Score++;
      this.updateScoresUI();

      // 勝負判定
      if (this.p1Score >= this.winLimit) {
        this.declareWinner("紅方烘焙師");
      } else if (this.p2Score >= this.winLimit) {
        this.declareWinner("藍方烘焙師");
      } else {
        // 同步回合制：搶得此分後換題並重新進入 3.0 秒思考倒數
        this.generateNextRoundQuestion();
        this.startBattleThinkingCountdown(3.0);
      }
    } else {
      AudioSynth.play('incorrect');
      // 顯示迷思提示並允許對手或自己重試
    }
  }
};
```

---

## 陸、 跨年級移植重構檢驗清單 (Checklist)

當在其他年級專案實裝本規範時，請對照以下清單進行確認：

- [ ] **1. 三部曲賽制完整性**：
  - 每回合題目載入時，是否強制進行 3.0 秒倒數？
  - 倒數期間點擊輸入格、按鈕是否有防偷跑攔截與左右晃動？
  - 倒數結束是否發出清脆三連音（`playBuzzerOpen`）並解鎖作答？
  - 是否為「率先算對提交者得分獲勝」？
- [ ] **2. 說明文案正確性**：
  - 首頁秘笈彈窗中的「雙人對決賽制」是否已更新為「3 秒讀題 ➔ 搶答爭奪 ➔ 率先答對獲勝」？
  - 對決設定畫面是否有對應的提示標籤？
- [ ] **3. 數學與排版標準**：
  - 任何分數符號皆遵守 OMML 直式分數結構（嚴禁斜角 `/` 或國字分數）。
  - 所有文字（包含提示、按鈕、說明、反饋）大小皆在 12pt（16px）以上。
- [ ] **4. 自動化測試驗證**：
  - 執行本地端測試（如 `node run_playtest.js`）確認雙人對戰測試鏈全數合格。
