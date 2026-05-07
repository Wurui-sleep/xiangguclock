// ===== 状态 =====
const state = {
  phase: 'focus',       // 'focus' | 'shortBreak' | 'longBreak'
  status: 'idle',       // 'idle' | 'running' | 'paused'
  timeLeft: 25 * 60,    // 秒
  totalTime: 25 * 60,
  pomodorosCompleted: 0,
  pomodorosForLongBreak: 0,
  timerId: null,
  settings: {
    focusDuration: 25,
    shortBreak: 5,
    longBreak: 15,
    soundEnabled: true,
    autoStart: false,
  },
};

// ===== DOM 元素 =====
const $minutes = document.querySelector('.minutes');
const $seconds = document.querySelector('.seconds');
const $phaseLabel = document.querySelector('.phase-label');
const $btnStart = document.getElementById('btnStart');
const $btnPause = document.getElementById('btnPause');
const $btnStop = document.getElementById('btnStop');
const $pomodoroCount = document.getElementById('pomodoroCount');
const $progressRing = document.querySelector('.progress-ring');
const $mushroomWrapper = document.querySelector('.mushroom-wrapper');
const $settingsOverlay = document.getElementById('settingsOverlay');
const $btnSettings = document.getElementById('btnSettings');
const $btnSave = document.getElementById('btnSave');
const $btnCancel = document.getElementById('btnCancel');
const $focusDuration = document.getElementById('focusDuration');
const $shortBreak = document.getElementById('shortBreak');
const $longBreak = document.getElementById('longBreak');
const $soundToggle = document.getElementById('soundToggle');
const $autoStartToggle = document.getElementById('autoStartToggle');

// ===== 初始化 =====
const circumference = 2 * Math.PI * 70; // r=70
$progressRing.style.strokeDasharray = circumference;

function init() {
  loadSettings();
  applySettings();
  updateDisplay();
  bindEvents();
}

// ===== 显示更新 =====
function updateDisplay() {
  const mins = Math.floor(state.timeLeft / 60);
  const secs = state.timeLeft % 60;
  $minutes.textContent = String(mins).padStart(2, '0');
  $seconds.textContent = String(secs).padStart(2, '0');

  // 进度环
  const progress = 1 - state.timeLeft / state.totalTime;
  const offset = circumference * (1 - progress);
  $progressRing.style.strokeDashoffset = offset;

  // 阶段标签
  const labels = {
    focus: '专注中',
    shortBreak: '短休息',
    longBreak: '长休息',
  };
  $phaseLabel.textContent = state.status === 'idle' ? '准备开始' : labels[state.phase];

  // 番茄计数
  $pomodoroCount.textContent = state.pomodorosCompleted;

  // 状态 class
  $mushroomWrapper.classList.toggle('timer-running', state.status === 'running');
  $mushroomWrapper.classList.toggle('timer-complete', false);
  $mushroomWrapper.classList.toggle('timer-resting', state.phase === 'shortBreak' || state.phase === 'longBreak');

  // 按钮状态
  $btnStart.disabled = state.status === 'running';
  $btnPause.disabled = state.status !== 'running';
  $btnStop.disabled = state.status === 'idle';
}

// ===== 计时核心 =====
function startTimer() {
  if (state.status === 'idle') {
    resetForPhase();
  }
  state.status = 'running';
  updateDisplay();

  state.timerId = setInterval(() => {
    state.timeLeft--;
    if (state.timeLeft <= 0) {
      clearInterval(state.timerId);
      state.timerId = null;
      onTimerComplete();
    }
    updateDisplay();
  }, 1000);
}

function pauseTimer() {
  if (state.status === 'running') {
    state.status = 'paused';
    clearInterval(state.timerId);
    state.timerId = null;
    updateDisplay();
  }
}

function stopTimer() {
  clearInterval(state.timerId);
  state.timerId = null;
  state.status = 'idle';
  state.timeLeft = state.totalTime;
  $mushroomWrapper.classList.remove('timer-complete', 'timer-running', 'timer-resting');
  updateDisplay();
}

function resetForPhase() {
  const durations = {
    focus: state.settings.focusDuration,
    shortBreak: state.settings.shortBreak,
    longBreak: state.settings.longBreak,
  };
  const mins = durations[state.phase] || 25;
  state.totalTime = mins * 60;
  state.timeLeft = state.totalTime;
}

function onTimerComplete() {
  // 播放提示音
  if (state.settings.soundEnabled) {
    playBeep();
  }

  // 发送桌面通知
  if (state.phase === 'focus') {
    state.pomodorosCompleted++;
    state.pomodorosForLongBreak++;
    window.electronAPI.sendNotification('香菇钟', '专注完成！休息一下吧');

    if (state.pomodorosForLongBreak >= 4) {
      state.pomodorosForLongBreak = 0;
      state.phase = 'longBreak';
    } else {
      state.phase = 'shortBreak';
    }
  } else {
    window.electronAPI.sendNotification('香菇钟', '休息结束，继续加油！');
    state.phase = 'focus';
  }

  // 庆祝动画
  $mushroomWrapper.classList.add('timer-complete');
  setTimeout(() => $mushroomWrapper.classList.remove('timer-complete'), 1500);

  resetForPhase();
  updateDisplay();

  // 自动开始
  if (state.settings.autoStart) {
    setTimeout(() => startTimer(), 2000);
  } else {
    state.status = 'idle';
    updateDisplay();
  }
}

// ===== 提示音 (Web Audio API) =====
function playBeep() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    gainNode.gain.value = 0.3;

    oscillator.start();
    setTimeout(() => {
      oscillator.stop();
      audioCtx.close();
    }, 300);
  } catch (e) {
    // 静默失败
  }
}

// ===== 设置 =====
function loadSettings() {
  try {
    const saved = localStorage.getItem('xianggu-settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      Object.assign(state.settings, parsed);
    }
    const count = localStorage.getItem('xianggu-count');
    const countDate = localStorage.getItem('xianggu-count-date');
    const today = new Date().toDateString();
    if (count && countDate === today) {
      state.pomodorosCompleted = parseInt(count, 10);
    } else {
      state.pomodorosCompleted = 0;
    }
  } catch (e) {
    // 静默失败
  }
}

function saveSettings() {
  state.settings.focusDuration = clamp(parseInt($focusDuration.value, 10), 1, 120);
  state.settings.shortBreak = clamp(parseInt($shortBreak.value, 10), 1, 30);
  state.settings.longBreak = clamp(parseInt($longBreak.value, 10), 1, 60);
  state.settings.soundEnabled = $soundToggle.checked;
  state.settings.autoStart = $autoStartToggle.checked;

  localStorage.setItem('xianggu-settings', JSON.stringify(state.settings));
  localStorage.setItem('xianggu-count', state.pomodorosCompleted.toString());
  localStorage.setItem('xianggu-count-date', new Date().toDateString());

  applySettings();
  if (state.status === 'idle') {
    resetForPhase();
    updateDisplay();
  }
}

function applySettings() {
  $focusDuration.value = state.settings.focusDuration;
  $shortBreak.value = state.settings.shortBreak;
  $longBreak.value = state.settings.longBreak;
  $soundToggle.checked = state.settings.soundEnabled;
  $autoStartToggle.checked = state.settings.autoStart;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// ===== 事件绑定 =====
function bindEvents() {
  $btnStart.addEventListener('click', startTimer);
  $btnPause.addEventListener('click', pauseTimer);
  $btnStop.addEventListener('click', stopTimer);

  $btnSettings.addEventListener('click', () => {
    $settingsOverlay.classList.add('active');
  });

  $btnSave.addEventListener('click', () => {
    saveSettings();
    $settingsOverlay.classList.remove('active');
  });

  $btnCancel.addEventListener('click', () => {
    $settingsOverlay.classList.remove('active');
  });

  $settingsOverlay.addEventListener('click', (e) => {
    if (e.target === $settingsOverlay) {
      $settingsOverlay.classList.remove('active');
    }
  });
}

// ===== 启动 =====
init();
