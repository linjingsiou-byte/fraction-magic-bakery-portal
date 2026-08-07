/**
 * 數獨 300 題 - 互動教學與自主學習 Web App (app.js)
 * 引用洪進益老師《數獨300題》教材
 * 包含 Firebase Firestore 雲端資料庫雙向同步與老師班級即時看板
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. Firebase 雲端資料庫初始化 (使用使用者提供之金鑰)
  // --------------------------------------------------------------------------
  const firebaseConfig = {
    apiKey: "AIzaSyBcZOZSrVxpNuEVcquzVuzMiY8KSSC3eeo",
    authDomain: "sudoku-300-app.firebaseapp.com",
    projectId: "sudoku-300-app",
    storageBucket: "sudoku-300-app.firebasestorage.app",
    messagingSenderId: "831218322862",
    appId: "1:831218322862:web:37eda186297d4b3ddc4c3f",
    measurementId: "G-PPJ878X46Y"
  };

  let db = null;
  let isFirebaseReady = false;

  function initFirebase() {
    try {
      if (typeof firebase !== 'undefined') {
        if (!firebase.apps.length) {
          firebase.initializeApp(firebaseConfig);
        }
        db = firebase.firestore();
        isFirebaseReady = true;
        const statusEl = document.getElementById('cloud-sync-status');
        if (statusEl) {
          statusEl.textContent = '☁️ 雲端資料庫已連線';
          statusEl.style.background = 'rgba(16, 185, 129, 0.3)';
        }
      }
    } catch (e) {
      console.warn('Firebase initialization error:', e);
      const statusEl = document.getElementById('cloud-sync-status');
      if (statusEl) {
        statusEl.textContent = '💾 本地端模式 (未同步)';
        statusEl.style.background = 'rgba(245, 158, 11, 0.3)';
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. 全域狀態管理與儲存
  // --------------------------------------------------------------------------
  const STORAGE_KEY = 'SUDOKU_300_STUDENT_PROGRESS_V1';

  let studentData = {
    info: { name: '訪客學生', class: '', number: '' },
    progress: { low: {}, medium: {}, high: {} }
  };

  let gameState = {
    grade: 'low',             // 'low', 'medium', 'high'
    puzzleId: 1,
    puzzle: null,
    gridSize: 4,
    blockRows: 2,
    blockCols: 2,
    grid: [],                 // 2D 矩陣 [r][c] = number
    drafts: [],               // 2D 矩陣 [r][c] = Set of numbers
    selectedCell: null,       // { r, c }
    selectedNumber: null,     // 選數字連續填模式選中的數字
    inputMode: 'cell-first',  // 'cell-first' 或 'number-first'
    draftMode: false,
    autoCheck: false,
    soundEnabled: true,
    historyStack: [],         // 復原紀錄
    timerSec: 0,
    timerInterval: null,
    filter: 'all'
  };

  // 老師後台資料快取
  let teacherAllStudents = [];

  // Web Audio API 音效合成器
  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playSound(type) {
    if (!gameState.soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;

      if (type === 'select') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.05);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === 'fill') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.06);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === 'erase') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.08);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'error') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.setValueAtTime(140, now + 0.1);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'win') {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = freq;
          o.connect(g);
          g.connect(ctx.destination);
          const t = now + idx * 0.1;
          g.gain.setValueAtTime(0.2, t);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
          o.start(t);
          o.stop(t + 0.25);
        });
      }
    } catch (e) {
      console.warn('Audio error:', e);
    }
  }

  // 本地端資料載入與同步
  function loadStudentData() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        studentData = JSON.parse(saved);
        if (!studentData.info) studentData.info = { name: '訪客學生', class: '', number: '' };
        if (!studentData.progress) studentData.progress = { low: {}, medium: {}, high: {} };
      }
    } catch (e) {
      console.warn('Unable to load localStorage:', e);
    }
  }

  function saveStudentData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(studentData));
    } catch (e) {
      console.warn('Unable to save localStorage:', e);
    }
    // 同步上傳至 Firebase 雲端資料庫
    syncToFirebaseCloud();
  }

  // --------------------------------------------------------------------------
  // Firebase 雲端雙向同步邏輯
  // --------------------------------------------------------------------------
  function syncToFirebaseCloud() {
    if (!isFirebaseReady || !db) return;
    const name = studentData.info.name || '訪客學生';
    const sClass = studentData.info.class || '未指定班級';

    // 建立獨一無二的學生雲端 Document Key
    const docKey = `${sClass}_${name}`.replace(/[\/\.#$\[\]]/g, '_');

    const payload = {
      className: sClass,
      studentName: name,
      studentNumber: studentData.info.number || '',
      progress: studentData.progress,
      lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
    };

    db.collection('sudoku_students').doc(docKey).set(payload, { merge: true })
      .then(() => {
        console.log('Firebase synced successfully!');
      })
      .catch(err => {
        console.warn('Firebase sync error:', err);
      });
  }

  function loadFromFirebaseCloud(sClass, name) {
    if (!isFirebaseReady || !db) return;
    const docKey = `${sClass}_${name}`.replace(/[\/\.#$\[\]]/g, '_');

    db.collection('sudoku_students').doc(docKey).get().then(doc => {
      if (doc.exists) {
        const cloudData = doc.data();
        if (cloudData.progress) {
          // 合併雲端與本地進度
          studentData.progress = mergeProgress(studentData.progress, cloudData.progress);
          saveStudentData();
          renderLevelGrid();
          console.log('Downloaded cloud progress successfully!');
        }
      }
    }).catch(err => {
      console.warn('Cloud fetch error:', err);
    });
  }

  function mergeProgress(localP, cloudP) {
    const res = { low: {}, medium: {}, high: {} };
    ['low', 'medium', 'high'].forEach(g => {
      const lG = localP[g] || {};
      const cG = cloudP[g] || {};
      const allKeys = new Set([...Object.keys(lG), ...Object.keys(cG)]);
      allKeys.forEach(k => {
        const lItem = lG[k];
        const cItem = cG[k];
        if (lItem && cItem) {
          res[g][k] = {
            completed: true,
            stars: Math.max(lItem.stars || 0, cItem.stars || 0),
            timeSec: Math.min(lItem.timeSec || 9999, cItem.timeSec || 9999)
          };
        } else {
          res[g][k] = lItem || cItem;
        }
      });
    });
    return res;
  }

  // Save State to History (for Undo)
  function pushHistory() {
    const gridCopy = gameState.grid.map(row => [...row]);
    const draftsCopy = gameState.drafts.map(row => row.map(set => new Set(set)));
    gameState.historyStack.push({ grid: gridCopy, drafts: draftsCopy });
    if (gameState.historyStack.length > 30) gameState.historyStack.shift();
  }

  function undoLastAction() {
    if (gameState.historyStack.length === 0) return;
    const last = gameState.historyStack.pop();
    gameState.grid = last.grid;
    gameState.drafts = last.drafts;
    playSound('erase');
    renderBoardCells();
  }

  // --------------------------------------------------------------------------
  // 3. DOM 元素快取與事件
  // --------------------------------------------------------------------------
  const DOM = {
    btnSoundToggle: document.getElementById('btn-sound-toggle'),
    displayUserName: document.getElementById('display-user-name'),
    displayUserClass: document.getElementById('display-user-class'),
    btnStudentInfo: document.getElementById('btn-student-info'),
    btnShowReport: document.getElementById('btn-show-report'),
    btnTeacherDashboard: document.getElementById('btn-teacher-dashboard'),

    gradeTabs: document.querySelectorAll('.grade-tab'),
    levelSelectSection: document.getElementById('level-select-section'),
    gameSection: document.getElementById('game-section'),

    currentGradeTitle: document.getElementById('current-grade-title'),
    gradeProgressText: document.getElementById('grade-progress-text'),
    btnFilters: document.querySelectorAll('.btn-filter'),
    levelGrid: document.getElementById('level-grid'),

    btnBackLevels: document.getElementById('btn-back-levels'),
    puzzleTitle: document.getElementById('puzzle-title'),
    puzzleDifficulty: document.getElementById('puzzle-difficulty'),
    puzzleTimer: document.getElementById('puzzle-timer'),
    btnReset: document.getElementById('btn-reset'),

    sudokuBoard: document.getElementById('sudoku-board'),
    tipContent: document.getElementById('tip-content'),
    btnModeCell: document.getElementById('btn-mode-cell'),
    btnModeNumber: document.getElementById('btn-mode-number'),
    btnDraftMode: document.getElementById('btn-draft-mode'),
    draftStatusText: document.getElementById('draft-status-text'),
    chkAutoCheck: document.getElementById('chk-auto-check'),
    numpad: document.getElementById('numpad'),
    btnHint: document.getElementById('btn-hint'),
    btnSubmit: document.getElementById('btn-submit'),

    modalFeedback: document.getElementById('modal-feedback'),
    feedbackIcon: document.getElementById('feedback-icon'),
    feedbackTitle: document.getElementById('feedback-title'),
    feedbackBody: document.getElementById('feedback-body'),
    btnCloseFeedback: document.getElementById('btn-close-feedback'),
    btnNextPuzzle: document.getElementById('btn-next-puzzle'),

    modalStudentInfo: document.getElementById('modal-student-info'),
    formStudentInfo: document.getElementById('form-student-info'),
    inputClass: document.getElementById('input-class'),
    inputName: document.getElementById('input-name'),
    inputNo: document.getElementById('input-no'),

    modalReport: document.getElementById('modal-report'),
    btnCloseReport: document.getElementById('btn-close-report'),
    btnPrintReport: document.getElementById('btn-print-report'),
    btnClearData: document.getElementById('btn-clear-data'),

    certClass: document.getElementById('cert-class'),
    certName: document.getElementById('cert-name'),
    certDate: document.getElementById('cert-date'),
    certTotalCompleted: document.getElementById('cert-total-completed'),
    certTotalStars: document.getElementById('cert-total-stars'),
    certLowCount: document.getElementById('cert-low-count'),
    certMidCount: document.getElementById('cert-mid-count'),
    certHighCount: document.getElementById('cert-high-count'),

    // 老師班級看板 DOM
    modalTeacher: document.getElementById('modal-teacher'),
    btnCloseTeacher: document.getElementById('btn-close-teacher'),
    btnCloseTeacherBottom: document.getElementById('btn-close-teacher-bottom'),
    btnRefreshTeacher: document.getElementById('btn-refresh-teacher'),
    btnExportCsv: document.getElementById('btn-export-csv'),
    teacherSearchInput: document.getElementById('teacher-search-input'),
    teacherTableBody: document.getElementById('teacher-table-body')
  };

  function initApp() {
    initFirebase();
    loadStudentData();
    updateUserInfoUI();

    DOM.btnSoundToggle.addEventListener('click', () => {
      gameState.soundEnabled = !gameState.soundEnabled;
      DOM.btnSoundToggle.textContent = gameState.soundEnabled ? '🔊 音效' : '🔇 靜音';
    });

    DOM.gradeTabs.forEach(tab => {
      tab.addEventListener('click', () => switchGrade(tab.dataset.grade));
    });

    DOM.btnFilters.forEach(btn => {
      btn.addEventListener('click', () => {
        DOM.btnFilters.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.filter = btn.dataset.filter;
        renderLevelGrid();
      });
    });

    DOM.btnModeCell.addEventListener('click', () => setInputMode('cell-first'));
    DOM.btnModeNumber.addEventListener('click', () => setInputMode('number-first'));

    DOM.btnBackLevels.addEventListener('click', showLevelSelectView);

    DOM.btnReset.addEventListener('click', () => {
      if (confirm('確定要重新開始這一題嗎？已經輸入的數字將會清空。')) {
        resetCurrentPuzzle();
      }
    });

    DOM.btnDraftMode.addEventListener('click', toggleDraftMode);

    DOM.chkAutoCheck.addEventListener('change', (e) => {
      gameState.autoCheck = e.target.checked;
      renderBoardHighlights();
    });

    DOM.btnHint.addEventListener('click', giveHint);
    DOM.btnSubmit.addEventListener('click', checkAnswerAndSubmit);

    DOM.btnStudentInfo.addEventListener('click', () => {
      DOM.inputClass.value = studentData.info.class || '';
      DOM.inputName.value = studentData.info.name || '';
      DOM.inputNo.value = studentData.info.number || '';
      openModal(DOM.modalStudentInfo);
    });

    DOM.formStudentInfo.addEventListener('submit', (e) => {
      e.preventDefault();
      studentData.info = {
        class: DOM.inputClass.value.trim(),
        name: DOM.inputName.value.trim(),
        number: DOM.inputNo.value.trim()
      };
      saveStudentData();
      updateUserInfoUI();
      closeModal(DOM.modalStudentInfo);

      // 自動從雲端下載歷史進度
      loadFromFirebaseCloud(studentData.info.class, studentData.info.name);
    });

    DOM.btnCloseFeedback.addEventListener('click', () => closeModal(DOM.modalFeedback));
    DOM.btnNextPuzzle.addEventListener('click', () => {
      closeModal(DOM.modalFeedback);
      if (gameState.puzzleId < 100) {
        startPuzzle(gameState.grade, gameState.puzzleId + 1);
      } else {
        showLevelSelectView();
      }
    });

    DOM.btnShowReport.addEventListener('click', openReportModal);
    DOM.btnCloseReport.addEventListener('click', () => closeModal(DOM.modalReport));
    DOM.btnPrintReport.addEventListener('click', () => window.print());
    DOM.btnClearData.addEventListener('click', () => {
      if (confirm('警告：這將會清除您所有的解答與通關紀錄，確定要清空嗎？')) {
        studentData.progress = { low: {}, medium: {}, high: {} };
        saveStudentData();
        renderLevelGrid();
        closeModal(DOM.modalReport);
        alert('紀錄已清空。');
      }
    });

    // 老師班級看板事件
    DOM.btnTeacherDashboard.addEventListener('click', openTeacherDashboard);
    DOM.btnCloseTeacher.addEventListener('click', () => closeModal(DOM.modalTeacher));
    DOM.btnCloseTeacherBottom.addEventListener('click', () => closeModal(DOM.modalTeacher));
    DOM.btnRefreshTeacher.addEventListener('click', fetchTeacherDataFromCloud);
    DOM.btnExportCsv.addEventListener('click', exportTeacherDataCSV);
    DOM.teacherSearchInput.addEventListener('input', renderTeacherTable);

    document.addEventListener('keydown', handleKeyDown);

    switchGrade('low');
  }

  function updateUserInfoUI() {
    DOM.displayUserName.textContent = studentData.info.name || '訪客學生';
    DOM.displayUserClass.textContent = studentData.info.class ? `(${studentData.info.class})` : '';
  }

  function setInputMode(mode) {
    gameState.inputMode = mode;
    DOM.btnModeCell.classList.toggle('active', mode === 'cell-first');
    DOM.btnModeNumber.classList.toggle('active', mode === 'number-first');

    if (mode === 'cell-first') {
      gameState.selectedNumber = null;
    } else {
      if (!gameState.selectedNumber) gameState.selectedNumber = 1;
    }
    renderNumpad();
    renderBoardHighlights();
  }

  function switchGrade(grade) {
    gameState.grade = grade;

    DOM.gradeTabs.forEach(tab => {
      tab.classList.toggle('active', tab.dataset.grade === grade);
    });

    const titleMap = {
      low: '低年級 4×4 數獨 (100題)',
      medium: '中年級 6×6 數獨 (100題)',
      high: '高年級 9×9 數獨 (100題)'
    };
    DOM.currentGradeTitle.textContent = titleMap[grade];

    showLevelSelectView();
  }

  function showLevelSelectView() {
    stopTimer();
    DOM.gameSection.classList.remove('active');
    DOM.levelSelectSection.classList.add('active');
    renderLevelGrid();
  }

  function renderLevelGrid() {
    DOM.levelGrid.innerHTML = '';
    const gradePuzzles = SUDOKU_DATA[gameState.grade] || [];
    const gradeProgress = studentData.progress[gameState.grade] || {};

    let completedCount = 0;
    Object.values(gradeProgress).forEach(p => {
      if (p.completed) completedCount++;
    });

    DOM.gradeProgressText.textContent = `完成進度：${completedCount} / ${gradePuzzles.length} 題`;

    gradePuzzles.forEach(puzzle => {
      const pId = puzzle.id;
      const prog = gradeProgress[pId] || {};
      const isCompleted = prog.completed || false;
      const stars = prog.stars || 0;

      if (gameState.filter === 'completed' && !isCompleted) return;
      if (gameState.filter === 'uncompleted' && isCompleted) return;

      const card = document.createElement('div');
      card.className = `level-card ${isCompleted ? 'completed' : ''}`;
      
      let starsHtml = '';
      if (isCompleted) {
        starsHtml = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      } else {
        starsHtml = puzzle.difficulty || '★☆☆☆☆';
      }

      card.innerHTML = `
        ${isCompleted ? '<span class="completion-badge">✅</span>' : ''}
        <span class="level-num">第 ${pId} 題</span>
        <span class="stars">${starsHtml}</span>
      `;

      card.addEventListener('click', () => {
        playSound('select');
        startPuzzle(gameState.grade, pId);
      });

      DOM.levelGrid.appendChild(card);
    });
  }

  function startPuzzle(grade, puzzleId) {
    const list = SUDOKU_DATA[grade];
    if (!list || !list[puzzleId - 1]) return;

    gameState.grade = grade;
    gameState.puzzleId = puzzleId;
    gameState.puzzle = list[puzzleId - 1];
    gameState.gridSize = gameState.puzzle.gridSize;
    gameState.blockRows = gameState.puzzle.blockRows;
    gameState.blockCols = gameState.puzzle.blockCols;
    gameState.selectedCell = null;
    gameState.selectedNumber = null;
    gameState.draftMode = false;
    gameState.historyStack = [];
    
    DOM.btnDraftMode.classList.remove('active');
    DOM.draftStatusText.textContent = '關閉';

    gameState.grid = gameState.puzzle.initial.map(row => [...row]);
    gameState.drafts = Array.from({ length: gameState.gridSize }, () =>
      Array.from({ length: gameState.gridSize }, () => new Set())
    );

    const gradeNames = { low: '低年級', medium: '中年級', high: '高年級' };
    DOM.puzzleTitle.textContent = `${gradeNames[grade]} 第 ${puzzleId} 題`;
    DOM.puzzleDifficulty.textContent = `難度：${gameState.puzzle.difficulty || '★☆☆☆☆'}`;
    DOM.tipContent.textContent = gameState.puzzle.tip || '仔細觀察行列與宮格，找出唯一解！';

    buildSudokuBoard();
    renderNumpad();

    DOM.levelSelectSection.classList.remove('active');
    DOM.gameSection.classList.add('active');

    startTimer();
  }

  function resetCurrentPuzzle() {
    playSound('erase');
    gameState.grid = gameState.puzzle.initial.map(row => [...row]);
    gameState.drafts = Array.from({ length: gameState.gridSize }, () =>
      Array.from({ length: gameState.gridSize }, () => new Set())
    );
    gameState.selectedCell = null;
    gameState.historyStack = [];
    renderBoardCells();
  }

  function buildSudokuBoard() {
    const board = DOM.sudokuBoard;
    board.innerHTML = '';

    const size = gameState.gridSize;
    board.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    board.style.gridTemplateRows = `repeat(${size}, 1fr)`;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.r = r;
        cell.dataset.c = c;

        if ((c + 1) % gameState.blockCols === 0 && c < size - 1) {
          cell.classList.add('border-right-thick');
        }
        if ((r + 1) % gameState.blockRows === 0 && r < size - 1) {
          cell.classList.add('border-bottom-thick');
        }

        cell.addEventListener('click', () => handleCellClick(r, c));
        board.appendChild(cell);
      }
    }

    renderBoardCells();
  }

  function renderBoardCells() {
    const size = gameState.gridSize;
    const initial = gameState.puzzle.initial;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = DOM.sudokuBoard.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
        if (!cell) continue;

        cell.innerHTML = '';
        const val = gameState.grid[r][c];
        const isGiven = initial[r][c] !== 0;

        cell.className = 'cell';
        if ((c + 1) % gameState.blockCols === 0 && c < size - 1) cell.classList.add('border-right-thick');
        if ((r + 1) % gameState.blockRows === 0 && r < size - 1) cell.classList.add('border-bottom-thick');

        if (isGiven) {
          cell.classList.add('given');
          cell.textContent = val;
        } else if (val !== 0) {
          cell.classList.add('user-filled');
          cell.textContent = val;
        } else {
          const draftSet = gameState.drafts[r][c];
          if (draftSet && draftSet.size > 0) {
            const draftGrid = document.createElement('div');
            draftGrid.className = `draft-grid grid-${size}`;
            
            for (let num = 1; num <= size; num++) {
              const draftNum = document.createElement('div');
              draftNum.className = 'draft-num';
              if (draftSet.has(num)) {
                draftNum.textContent = num;
              }
              draftGrid.appendChild(draftNum);
            }
            cell.appendChild(draftGrid);
          }
        }
      }
    }

    renderNumpad();
    renderBoardHighlights();
  }

  function handleCellClick(r, c) {
    if (gameState.inputMode === 'number-first' && gameState.selectedNumber) {
      selectCell(r, c);
      fillNumberToCell(r, c, gameState.selectedNumber);
    } else {
      playSound('select');
      selectCell(r, c);
    }
  }

  function selectCell(r, c) {
    gameState.selectedCell = { r, c };
    renderBoardHighlights();
  }

  function renderBoardHighlights() {
    const size = gameState.gridSize;
    const sel = gameState.selectedCell;

    let activeHighlightNum = 0;
    if (gameState.inputMode === 'number-first' && gameState.selectedNumber) {
      activeHighlightNum = gameState.selectedNumber;
    } else if (sel) {
      activeHighlightNum = gameState.grid[sel.r][sel.c];
    }

    let conflictMap = Array.from({ length: size }, () => Array(size).fill(false));
    if (gameState.autoCheck) {
      findConflicts(conflictMap);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = DOM.sudokuBoard.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
        if (!cell) continue;

        cell.classList.remove('selected', 'highlight-line', 'highlight-same', 'conflict');

        if (sel) {
          if (r === sel.r && c === sel.c) {
            cell.classList.add('selected');
          } else if (r === sel.r || c === sel.c || isInSameBlock(r, c, sel.r, sel.c)) {
            cell.classList.add('highlight-line');
          }
        }

        if (activeHighlightNum !== 0 && gameState.grid[r][c] === activeHighlightNum) {
          cell.classList.add('highlight-same');
        }

        if (conflictMap[r][c]) {
          cell.classList.add('conflict');
        }
      }
    }
  }

  function isInSameBlock(r1, c1, r2, c2) {
    const bR1 = Math.floor(r1 / gameState.blockRows);
    const bC1 = Math.floor(c1 / gameState.blockCols);
    const bR2 = Math.floor(r2 / gameState.blockRows);
    const bC2 = Math.floor(c2 / gameState.blockCols);
    return bR1 === bR2 && bC1 === bC2;
  }

  function renderNumpad() {
    const pad = DOM.numpad;
    pad.innerHTML = '';
    const size = gameState.gridSize;

    pad.className = `numpad-grid grid-${size}`;

    const counts = {};
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const v = gameState.grid[r][c];
        if (v !== 0) counts[v] = (counts[v] || 0) + 1;
      }
    }

    for (let num = 1; num <= size; num++) {
      const count = counts[num] || 0;
      const isCompleted = count === size;

      const btn = document.createElement('button');
      btn.className = 'num-btn';
      if (gameState.inputMode === 'number-first' && gameState.selectedNumber === num) {
        btn.classList.add('selected-number');
      }
      if (isCompleted) {
        btn.classList.add('completed-number');
      }

      const numText = document.createElement('span');
      numText.textContent = num;

      const remBadge = document.createElement('span');
      remBadge.className = 'rem-badge';
      remBadge.textContent = isCompleted ? '✓' : `缺${size - count}`;

      btn.appendChild(numText);
      btn.appendChild(remBadge);

      btn.addEventListener('click', () => {
        if (gameState.inputMode === 'number-first') {
          playSound('select');
          gameState.selectedNumber = num;
          renderNumpad();
          renderBoardHighlights();
        } else {
          handleNumberInput(num);
        }
      });
      pad.appendChild(btn);
    }

    const undoBtn = document.createElement('button');
    undoBtn.className = 'num-btn btn-undo';
    undoBtn.textContent = '🪃 復原';
    undoBtn.addEventListener('click', undoLastAction);
    pad.appendChild(undoBtn);

    const eraseBtn = document.createElement('button');
    eraseBtn.className = 'num-btn btn-erase';
    eraseBtn.textContent = '❌ 擦除';
    eraseBtn.addEventListener('click', handleEraseInput);
    pad.appendChild(eraseBtn);
  }

  function toggleDraftMode() {
    gameState.draftMode = !gameState.draftMode;
    DOM.btnDraftMode.classList.toggle('active', gameState.draftMode);
    DOM.draftStatusText.textContent = gameState.draftMode ? '開啟中 ✏️' : '關閉';
    playSound('select');
  }

  function fillNumberToCell(r, c, num) {
    if (gameState.puzzle.initial[r][c] !== 0) return;

    pushHistory();

    if (gameState.draftMode) {
      gameState.grid[r][c] = 0;
      const set = gameState.drafts[r][c];
      if (set.has(num)) set.delete(num);
      else set.add(num);
      playSound('select');
    } else {
      gameState.grid[r][c] = num;
      gameState.drafts[r][c].clear();
      playSound('fill');
    }

    renderBoardCells();
  }

  function handleNumberInput(num) {
    if (!gameState.selectedCell) return;
    const { r, c } = gameState.selectedCell;
    fillNumberToCell(r, c, num);
  }

  function handleEraseInput() {
    if (!gameState.selectedCell) return;
    const { r, c } = gameState.selectedCell;
    if (gameState.puzzle.initial[r][c] !== 0) return;

    pushHistory();
    gameState.grid[r][c] = 0;
    gameState.drafts[r][c].clear();
    playSound('erase');
    renderBoardCells();
  }

  function handleKeyDown(e) {
    if (!DOM.gameSection.classList.contains('active')) return;

    if (e.key >= '1' && e.key <= String(gameState.gridSize)) {
      const num = parseInt(e.key, 10);
      if (gameState.inputMode === 'number-first') {
        gameState.selectedNumber = num;
        renderNumpad();
        renderBoardHighlights();
      } else {
        handleNumberInput(num);
      }
      return;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
      handleEraseInput();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      undoLastAction();
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      if (!gameState.selectedCell) {
        selectCell(0, 0);
        return;
      }
      let { r, c } = gameState.selectedCell;
      const size = gameState.gridSize;

      if (e.key === 'ArrowUp') r = (r - 1 + size) % size;
      if (e.key === 'ArrowDown') r = (r + 1) % size;
      if (e.key === 'ArrowLeft') c = (c - 1 + size) % size;
      if (e.key === 'ArrowRight') c = (c + 1) % size;

      selectCell(r, c);
    }
  }

  // --------------------------------------------------------------------------
  // 7. 衝突與解答診斷引擎 (Diagnostic & Submission Engine)
  // --------------------------------------------------------------------------
  function findConflicts(conflictMap) {
    const size = gameState.gridSize;
    const grid = gameState.grid;

    for (let i = 0; i < size; i++) {
      let rowSeen = {};
      let colSeen = {};
      for (let j = 0; j < size; j++) {
        const rVal = grid[i][j];
        if (rVal !== 0) {
          if (rowSeen[rVal] !== undefined) {
            conflictMap[i][j] = true;
            conflictMap[i][rowSeen[rVal]] = true;
          } else {
            rowSeen[rVal] = j;
          }
        }
        const cVal = grid[j][i];
        if (cVal !== 0) {
          if (colSeen[cVal] !== undefined) {
            conflictMap[j][i] = true;
            conflictMap[colSeen[cVal]][i] = true;
          } else {
            colSeen[cVal] = j;
          }
        }
      }
    }

    const bRows = gameState.blockRows;
    const bCols = gameState.blockCols;

    for (let br = 0; br < size / bRows; br++) {
      for (let bc = 0; bc < size / bCols; bc++) {
        let blockSeen = {};
        for (let r = 0; r < bRows; r++) {
          for (let c = 0; c < bCols; c++) {
            const row = br * bRows + r;
            const col = bc * bCols + c;
            const val = grid[row][col];
            if (val !== 0) {
              if (blockSeen[val] !== undefined) {
                conflictMap[row][col] = true;
                const prev = blockSeen[val];
                conflictMap[prev.r][prev.c] = true;
              } else {
                blockSeen[val] = { r: row, c: col };
              }
            }
          }
        }
      }
    }
  }

  function checkAnswerAndSubmit() {
    const size = gameState.gridSize;
    const grid = gameState.grid;
    const solution = gameState.puzzle.solution;

    let emptyCount = 0;
    let conflictMap = Array.from({ length: size }, () => Array(size).fill(false));
    findConflicts(conflictMap);

    let conflictMessages = [];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 0) emptyCount++;
      }
    }

    for (let r = 0; r < size; r++) {
      let counts = {};
      for (let c = 0; c < size; c++) {
        const v = grid[r][c];
        if (v !== 0) counts[v] = (counts[v] || 0) + 1;
      }
      for (let v in counts) {
        if (counts[v] > 1) {
          conflictMessages.push(`⚠️ <strong>第 ${r + 1} 列</strong> 出現了重複的數字『${v}』`);
        }
      }
    }

    for (let c = 0; c < size; c++) {
      let counts = {};
      for (let r = 0; r < size; r++) {
        const v = grid[r][c];
        if (v !== 0) counts[v] = (counts[v] || 0) + 1;
      }
      for (let v in counts) {
        if (counts[v] > 1) {
          conflictMessages.push(`⚠️ <strong>第 ${c + 1} 行</strong> 出現了重複的數字『${v}』`);
        }
      }
    }

    let wrongCellsCount = 0;
    if (emptyCount === 0 && conflictMessages.length === 0) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (grid[r][c] !== solution[r][c]) wrongCellsCount++;
        }
      }
    }

    gameState.autoCheck = true;
    DOM.chkAutoCheck.checked = true;
    renderBoardHighlights();

    if (emptyCount === 0 && conflictMessages.length === 0 && wrongCellsCount === 0) {
      handleSuccess();
    } else {
      playSound('error');
      handleFailureFeedback(emptyCount, conflictMessages, wrongCellsCount);
    }
  }

  function handleSuccess() {
    stopTimer();
    playSound('win');

    let stars = 3;
    if (gameState.timerSec > 180) stars = 2;
    if (gameState.timerSec > 300) stars = 1;

    if (!studentData.progress[gameState.grade]) {
      studentData.progress[gameState.grade] = {};
    }
    studentData.progress[gameState.grade][gameState.puzzleId] = {
      completed: true,
      stars: stars,
      timeSec: gameState.timerSec
    };
    saveStudentData();

    if (typeof confetti === 'function') {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });
    }

    DOM.feedbackIcon.textContent = '🎉';
    DOM.feedbackTitle.textContent = '太棒了！完全正確！';
    
    const timeFormatted = formatTime(gameState.timerSec);
    const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);

    DOM.feedbackBody.innerHTML = `
      <div style="text-align: center; font-size: 13pt;">
        <p style="color: #10b981; font-weight: bold; margin-bottom: 6px;">恭喜順利完成這道數獨難關！</p>
        <p>⏱️ 解題花費時間：<strong>${timeFormatted}</strong></p>
        <p style="color: #f59e0b; font-size: 18pt; margin: 8px 0;">獲得星級：${starStr}</p>
        <p style="color: #64748b; font-size: 11pt;">成果已自動同步至 Firebase 雲端與您的學習歷程中。</p>
      </div>
    `;

    DOM.btnNextPuzzle.style.display = 'inline-flex';
    openModal(DOM.modalFeedback);
  }

  function handleFailureFeedback(emptyCount, conflictMessages, wrongCellsCount) {
    DOM.feedbackIcon.textContent = '🤔';
    DOM.feedbackTitle.textContent = '填答檢查提示';

    let html = '<ul style="list-style: none; padding-left: 0;">';

    if (emptyCount > 0) {
      html += `<li style="margin-bottom: 6px;">📝 還有 <strong>${emptyCount} 個格子</strong> 尚未填寫數字喔！</li>`;
    }

    if (conflictMessages.length > 0) {
      const showMsgs = conflictMessages.slice(0, 4);
      showMsgs.forEach(msg => {
        html += `<li style="margin-bottom: 6px;">${msg}</li>`;
      });
      if (conflictMessages.length > 4) {
        html += `<li style="margin-bottom: 6px; color: #64748b;">...還有其他重複格子，盤面上已為您以紅框標示。</li>`;
      }
    } else if (wrongCellsCount > 0) {
      html += `<li style="margin-bottom: 6px;">🔍 有些位置填入的數字不太符合題目最終解法喔，請再觀察看看！</li>`;
    }

    html += '</ul>';
    html += `
      <div style="margin-top: 12px; padding: 10px; background: #e0f2fe; border-radius: 8px; color: #0369a1;">
        💡 <strong>老師小提示：</strong>${gameState.puzzle.tip || '嘗試先找空格少、數字出現次數多的行列開始突破！'}
      </div>
    `;

    DOM.feedbackBody.innerHTML = html;
    DOM.btnNextPuzzle.style.display = 'none';
    openModal(DOM.modalFeedback);
  }

  function giveHint() {
    const size = gameState.gridSize;
    const grid = gameState.grid;
    const solution = gameState.puzzle.solution;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] !== solution[r][c]) {
          selectCell(r, c);
          playSound('select');
          DOM.feedbackIcon.textContent = '💡';
          DOM.feedbackTitle.textContent = '智慧解題提示';
          DOM.feedbackBody.innerHTML = `
            <p style="font-size: 13pt;">我們為您選中了 <strong>第 ${r + 1} 列、第 ${c + 1} 行</strong> 的格子！</p>
            <p style="font-size: 15pt; color: #4f46e5; margin-top: 8px; text-align: center;">👉 正確應該填入數字 <strong>${solution[r][c]}</strong></p>
          `;
          DOM.btnNextPuzzle.style.display = 'none';
          openModal(DOM.modalFeedback);
          return;
        }
      }
    }

    alert('您已經把所有格子都填完了喔！請點擊「繳交答案檢查」。');
  }

  // --------------------------------------------------------------------------
  // 8. 學習成果證明書 (Report Modal)
  // --------------------------------------------------------------------------
  function openReportModal() {
    updateUserInfoUI();

    DOM.certClass.textContent = studentData.info.class || '未指定班級';
    DOM.certName.textContent = studentData.info.name || '訪客學生';
    
    const today = new Date();
    DOM.certDate.textContent = `${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日`;

    let lowCompleted = 0, midCompleted = 0, highCompleted = 0;
    let totalStars = 0;

    Object.values(studentData.progress.low || {}).forEach(p => {
      if (p.completed) { lowCompleted++; totalStars += (p.stars || 0); }
    });
    Object.values(studentData.progress.medium || {}).forEach(p => {
      if (p.completed) { midCompleted++; totalStars += (p.stars || 0); }
    });
    Object.values(studentData.progress.high || {}).forEach(p => {
      if (p.completed) { highCompleted++; totalStars += (p.stars || 0); }
    });

    const totalCompleted = lowCompleted + midCompleted + highCompleted;

    DOM.certTotalCompleted.textContent = `${totalCompleted} / 300 題`;
    DOM.certTotalStars.textContent = `${totalStars} ★`;
    DOM.certLowCount.textContent = `${lowCompleted} / 100 題`;
    DOM.certMidCount.textContent = `${midCompleted} / 100 題`;
    DOM.certHighCount.textContent = `${highCompleted} / 100 題`;

    openModal(DOM.modalReport);
  }

  // --------------------------------------------------------------------------
  // 9. 老師端即時班級看板 (Teacher Dashboard)
  // --------------------------------------------------------------------------
  function openTeacherDashboard() {
    openModal(DOM.modalTeacher);
    fetchTeacherDataFromCloud();
  }

  function fetchTeacherDataFromCloud() {
    DOM.teacherTableBody.innerHTML = '<tr><td colspan="9" style="text-align:center;">即時連線 Firebase 載入全班資料中...</td></tr>';
    
    if (!isFirebaseReady || !db) {
      DOM.teacherTableBody.innerHTML = '<tr><td colspan="9" style="text-align:center; color:#ef4444;">Firebase 尚未連線，請檢查網路設定。</td></tr>';
      return;
    }

    db.collection('sudoku_students').get().then(snapshot => {
      teacherAllStudents = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        teacherAllStudents.push(data);
      });
      renderTeacherTable();
    }).catch(err => {
      console.warn('Teacher dashboard fetch error:', err);
      DOM.teacherTableBody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:#ef4444;">載入失敗: ${err.message}</td></tr>`;
    });
  }

  function renderTeacherTable() {
    const filter = (DOM.teacherSearchInput.value || '').trim().toLowerCase();
    const tbody = DOM.teacherTableBody;
    tbody.innerHTML = '';

    const list = teacherAllStudents.filter(s => {
      if (!filter) return true;
      const c = (s.className || '').toLowerCase();
      const n = (s.studentName || '').toLowerCase();
      return c.includes(filter) || n.includes(filter);
    });

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;">尚無符合條件的學生繳交資料。</td></tr>';
      return;
    }

    list.forEach(s => {
      const prog = s.progress || {};
      let lowC = 0, midC = 0, highC = 0, stars = 0;

      Object.values(prog.low || {}).forEach(p => { if (p.completed) { lowC++; stars += (p.stars || 0); } });
      Object.values(prog.medium || {}).forEach(p => { if (p.completed) { midC++; stars += (p.stars || 0); } });
      Object.values(prog.high || {}).forEach(p => { if (p.completed) { highC++; stars += (p.stars || 0); } });

      const totalC = lowC + midC + highC;
      let timeStr = '--';
      if (s.lastUpdated && s.lastUpdated.toDate) {
        const d = s.lastUpdated.toDate();
        timeStr = `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${s.className || '未指定'}</strong></td>
        <td>${s.studentName || '訪客'}</td>
        <td>${s.studentNumber || '-'}</td>
        <td><strong style="color:#4f46e5;">${totalC} / 300</strong></td>
        <td><span style="color:#f59e0b;">${stars} ★</span></td>
        <td>${lowC} / 100</td>
        <td>${midC} / 100</td>
        <td>${highC} / 100</td>
        <td style="color:#64748b; font-size:11pt;">${timeStr}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function exportTeacherDataCSV() {
    if (teacherAllStudents.length === 0) {
      alert('目前沒有學生資料可供匯出。');
      return;
    }

    let csvContent = '\uFEFF'; // UTF-8 BOM for Excel Chinese support
    csvContent += '班級,姓名,座號,總完成題數,獲得總星數,低年級(4x4),中年級(6x6),高年級(9x9),最後更新時間\n';

    teacherAllStudents.forEach(s => {
      const prog = s.progress || {};
      let lowC = 0, midC = 0, highC = 0, stars = 0;
      Object.values(prog.low || {}).forEach(p => { if (p.completed) { lowC++; stars += (p.stars || 0); } });
      Object.values(prog.medium || {}).forEach(p => { if (p.completed) { midC++; stars += (p.stars || 0); } });
      Object.values(prog.high || {}).forEach(p => { if (p.completed) { highC++; stars += (p.stars || 0); } });

      const totalC = lowC + midC + highC;
      let timeStr = '--';
      if (s.lastUpdated && s.lastUpdated.toDate) {
        const d = s.lastUpdated.toDate();
        timeStr = `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${d.getMinutes()}`;
      }

      csvContent += `"${s.className || ''}","${s.studentName || ''}","${s.studentNumber || ''}",${totalC},${stars},${lowC},${midC},${highC},"${timeStr}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `數獨300題_全班學習成果總表_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // --------------------------------------------------------------------------
  // 10. 工具函式 (Timer & Modal Utils)
  // --------------------------------------------------------------------------
  function startTimer() {
    stopTimer();
    gameState.timerSec = 0;
    DOM.puzzleTimer.textContent = '⏱️ 00:00';
    gameState.timerInterval = setInterval(() => {
      gameState.timerSec++;
      DOM.puzzleTimer.textContent = `⏱️ ${formatTime(gameState.timerSec)}`;
    }, 1000);
  }

  function stopTimer() {
    if (gameState.timerInterval) {
      clearInterval(gameState.timerInterval);
      gameState.timerInterval = null;
    }
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function openModal(el) {
    if (el) el.classList.add('active');
  }

  function closeModal(el) {
    if (el) el.classList.remove('active');
  }

  document.addEventListener('DOMContentLoaded', initApp);

})();
