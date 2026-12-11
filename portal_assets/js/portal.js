/*
  分數魔法烘焙屋傳送門 portal.js
  實作互動邏輯：語音讀題、合成魔法音效、卡片摺疊抽屜、碎星特效
*/

document.addEventListener('DOMContentLoaded', () => {
  initFloatingElements();
  initCardInteractions();
  initTTS();
  initSparkles();
  initGitHubPagesLinks();
});

// 1. 動態初始化背景漂浮物體 (Emojis)
function initFloatingElements() {
  const container = document.querySelector('.bg-sparkles');
  if (!container) return;

  const emojis = ['🧁', '🍪', '🍩', '🍞', '🍰', '🧙‍♂️', '✨', '🎈'];
  const count = 15;

  for (let i = 0; i < count; i++) {
    const item = document.createElement('div');
    item.className = 'floating-item';
    item.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    
    // 隨機定位與延遲
    item.style.left = `${Math.random() * 100}vw`;
    item.style.top = `${Math.random() * 100}vh`;
    item.style.animationDelay = `${Math.random() * -18}s`; // 負數延遲使動畫在隨機階段開始
    item.style.fontSize = `${1.2 + Math.random() * 1.5}rem`;
    
    // 隨機動畫速度
    const duration = 12 + Math.random() * 12;
    item.style.animationDuration = `${duration}s`;
    
    container.appendChild(item);
  }
}

// 2. Web Audio API 魔法音效生成器 (無外部音檔相依)
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playMagicSound(type) {
  try {
    const ctx = getAudioContext();
    const time = ctx.currentTime;
    
    if (type === 'click') {
      // 乾淨、輕快的點擊水滴聲
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, time); // C5
      osc.frequency.exponentialRampToValueAtTime(1046.50, time + 0.06); // C6
      
      gain.gain.setValueAtTime(0.15, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(time);
      osc.stop(time + 0.08);
    } 
    else if (type === 'expand') {
      // 魔法上升掃描聲
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(329.63, time); // E4
      osc.frequency.exponentialRampToValueAtTime(880.00, time + 0.18); // A5
      
      gain.gain.setValueAtTime(0.12, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(time);
      osc.stop(time + 0.2);
    } 
    else if (type === 'collapse') {
      // 魔法下降滑音
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880.00, time); // A5
      osc.frequency.exponentialRampToValueAtTime(329.63, time + 0.18); // E4
      
      gain.gain.setValueAtTime(0.12, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(time);
      osc.stop(time + 0.2);
    }
  } catch (e) {
    console.warn('AudioContext is not supported or allowed by user interaction yet:', e);
  }
}

// 3. 卡片點擊摺疊抽屜與音效
function initCardInteractions() {
  const cards = document.querySelectorAll('.magic-card');
  
  cards.forEach(card => {
    // 點選卡片任意處（除了按鈕）觸發展開
    card.addEventListener('click', (e) => {
      // 如果點擊的是傳送按鈕本身，不需要切換展開，直接跳轉
      if (e.target.closest('.portal-go-btn')) {
        playMagicSound('click');
        return;
      }
      
      e.preventDefault();
      
      const isExpanded = card.classList.contains('expanded');
      
      // 先關閉其他卡片 (選用，為了讓版面乾淨)
      cards.forEach(c => {
        if (c !== card && c.classList.contains('expanded')) {
          c.classList.remove('expanded');
        }
      });
      
      // 切換自身狀態
      if (isExpanded) {
        card.classList.remove('expanded');
        playMagicSound('collapse');
      } else {
        card.classList.add('expanded');
        playMagicSound('expand');
      }
    });
  });
}

// 4. 文字朗讀 (TTS) 邏輯
let currentSpeech = null;

function initTTS() {
  const btn = document.getElementById('btn-tts-intro');
  if (!btn) return;
  
  // 要朗讀的導言內容
  const textToSpeak = "歡迎光臨分數魔法烘焙屋傳送門！這套系統專門為國小二、三、四年級的小朋友設計。你可以選擇不同的烘焙屋，透過有趣的點心平分、切割、比大小、加減運算與等值分數魔法，一起來當個快樂的魔法烘焙大師吧！請點擊下方的卡片，查看精彩的關卡介紹並進入網站挑戰喔！";
  
  btn.addEventListener('click', (e) => {
    e.stopPropagation(); // 防止觸發背景特效
    
    // 如果正在朗讀，則停止
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setTTSState(false);
      return;
    }
    
    // 開始朗讀
    getAudioContext(); // 順便解鎖 AudioContext
    currentSpeech = new SpeechSynthesisUtterance(textToSpeak);
    currentSpeech.lang = 'zh-TW';
    currentSpeech.rate = 1.0;
    
    currentSpeech.onend = () => {
      setTTSState(false);
    };
    
    currentSpeech.onerror = () => {
      setTTSState(false);
    };
    
    setTTSState(true);
    window.speechSynthesis.speak(currentSpeech);
    playMagicSound('click');
  });
}

function setTTSState(isSpeaking) {
  const btn = document.getElementById('btn-tts-intro');
  if (!btn) return;
  
  if (isSpeaking) {
    btn.classList.add('speaking');
    btn.innerHTML = '<span class="btn-icon">⏹️</span><span class="btn-text">停止播放</span>';
  } else {
    btn.classList.remove('speaking');
    btn.innerHTML = '<span class="btn-icon">🔊</span><span class="btn-text">聽聽魔法引言</span>';
  }
}

// 5. 點擊噴灑碎星粒子特效
function initSparkles() {
  document.body.addEventListener('click', (e) => {
    // 只有在點擊互動元素或空白處時噴灑
    const target = e.target;
    if (target.closest('.magic-card') || target.closest('button') || target.closest('a') || target === document.body) {
      spawnSparkles(e.clientX, e.clientY);
    }
  });
}

function spawnSparkles(x, y) {
  const sparkles = ['✨', '⭐', '🧁', '🍬', '🍩', '🍪'];
  const count = 6 + Math.floor(Math.random() * 6);
  
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'sparkle-particle';
    el.textContent = sparkles[Math.floor(Math.random() * sparkles.length)];
    
    // 設定隨機發散向量
    const angle = Math.random() * Math.PI * 2;
    const distance = 40 + Math.random() * 80;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance;
    const rot = 90 + Math.random() * 270;
    
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--tx', `${tx}px`);
    el.style.setProperty('--ty', `${ty}px`);
    el.style.setProperty('--rot', `${rot}deg`);
    
    // 隨機大小
    el.style.fontSize = `${0.6 + Math.random() * 0.8}rem`;
    
    document.body.appendChild(el);
    
    // 動畫結束後移除
    setTimeout(() => {
      el.remove();
    }, 800);
  }
}

// 6. 動態改寫 GitHub Pages 絕對路徑 (只在線上環境生效，本地仍維持相對路徑)
function initGitHubPagesLinks() {
  if (window.location.hostname.includes('github.io')) {
    const linkMap = {
      'btn-link-v1': 'https://linjingsiou-byte.github.io/grade2-math-fraction-game/',
      'btn-link-v2': 'https://linjingsiou-byte.github.io/grade3-math-fraction-game/',
      'btn-link-v3': 'https://linjingsiou-byte.github.io/fraction-magic-bakery-3/',
      'btn-link-v4': 'https://linjingsiou-byte.github.io/fraction-bakery-game-4/',
      'btn-link-v5': 'https://linjingsiou-byte.github.io/equivalent-fractions-game/'
    };
    
    for (const [id, url] of Object.entries(linkMap)) {
      const el = document.getElementById(id);
      if (el) {
        el.setAttribute('href', url);
      }
    }
  }
}
