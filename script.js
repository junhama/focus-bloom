/**
 * Focus Bloom - 集中して庭を育てるポモドーロタイマー
 */

const CONFIG = {
    pomodoro: { focus: 25 * 60, break: 5 * 60, name: 'ポモドーロ' },
    long: { focus: 50 * 60, break: 10 * 60, name: 'ロング' },
    whisper: { focus: 25 * 60, break: 5 * 60, name: 'ウィスパー' }
};

const FLOWERS = [
    { emoji: '🌷', name: 'チューリップ', threshold: 5 },
    { emoji: '🌹', name: 'バラ', threshold: 10 },
    { emoji: '🌻', name: 'ひまわり', threshold: 20 },
    { emoji: '🌸', name: '桜', threshold: 30 },
    { emoji: '🌺', name: 'ハイビスカス', threshold: 50 }
];

// Storage
const Storage = {
    getData() {
        const data = localStorage.getItem('focus_bloom_data');
        return data ? JSON.parse(data) : {
            sessions: [],
            totalSessions: 0,
            currentStreak: 0,
            lastSessionDate: null,
            unlockedFlowers: ['🌼']
        };
    },
    saveData(data) {
        localStorage.setItem('focus_bloom_data', JSON.stringify(data));
    }
};

// Timer State
let timerState = {
    timeLeft: CONFIG.pomodoro.focus,
    isRunning: false,
    isBreak: false,
    mode: 'pomodoro',
    interval: null
};

// DOM Elements
const timeDisplay = document.getElementById('time-display');
const timerStatus = document.getElementById('timer-status');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const resetBtn = document.getElementById('reset-btn');
const bloomModal = document.getElementById('bloom-modal');
const closeModal = document.getElementById('close-modal');

// Initialize
function init() {
    loadMode();
    updateDisplay();
    renderGarden();
    renderCollection();
    updateStats();
    bindEvents();
}

function bindEvents() {
    startBtn.addEventListener('click', startTimer);
    pauseBtn.addEventListener('click', pauseTimer);
    resetBtn.addEventListener('click', resetTimer);
    closeModal.addEventListener('click', hideModal);
    
    document.querySelectorAll('input[name="mode"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            timerState.mode = e.target.value;
            resetTimer();
        });
    });
    
    // Page visibility API for background handling
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && timerState.isRunning && !timerState.isBreak) {
            // User left during focus - pause for user to return
            // In a real app, you might want different behavior
        }
    });
}

function updateDisplay() {
    const minutes = Math.floor(timerState.timeLeft / 60);
    const seconds = timerState.timeLeft % 60;
    timeDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    timerStatus.textContent = timerState.isBreak ? '休憩中' : '集中モード';
    
    if (timerState.isBreak) {
        timeDisplay.classList.add('break-mode');
    } else {
        timeDisplay.classList.remove('break-mode');
    }
}

function startTimer() {
    if (timerState.isRunning) return;
    
    timerState.isRunning = true;
    startBtn.classList.add('hidden');
    pauseBtn.classList.remove('hidden');
    
    // Request notification permission for whisper mode
    if (timerState.mode === 'whisper' && 'Notification' in window) {
        Notification.requestPermission();
    }
    
    timerState.interval = setInterval(() => {
        timerState.timeLeft--;
        
        if (timerState.timeLeft <= 0) {
            completeSession();
        }
        
        updateDisplay();
    }, 1000);
}

function pauseTimer() {
    if (!timerState.isRunning) return;
    
    timerState.isRunning = false;
    clearInterval(timerState.interval);
    
    startBtn.classList.remove('hidden');
    pauseBtn.classList.add('hidden');
}

function resetTimer() {
    pauseTimer();
    timerState.isBreak = false;
    timerState.timeLeft = CONFIG[timerState.mode].focus;
    updateDisplay();
}

function completeSession() {
    pauseTimer();
    
    if (!timerState.isBreak) {
        // Focus session complete - bloom a flower!
        const data = Storage.getData();
        data.sessions.push({
            date: new Date().toISOString(),
            mode: timerState.mode
        });
        data.totalSessions++;
        
        // Update streak
        const today = new Date().toDateString();
        const lastDate = data.lastSessionDate ? new Date(data.lastSessionDate).toDateString() : null;
        
        if (lastDate === today) {
            // Already completed today
        } else if (lastDate === new Date(Date.now() - 86400000).toDateString()) {
            // Consecutive day
            data.currentStreak++;
        } else {
            // Streak broken or first session
            data.currentStreak = 1;
        }
        
        data.lastSessionDate = new Date().toISOString();
        
        // Check for new flower unlocks
        const newUnlocked = FLOWERS
            .filter(f => f.threshold <= data.totalSessions)
            .map(f => f.emoji);
        
        const hasNewUnlock = newUnlocked.some(f => !data.unlockedFlowers.includes(f));
        data.unlockedFlowers = [...new Set([...data.unlockedFlowers, ...newUnlocked])];
        
        Storage.saveData(data);
        
        updateStats();
        renderGarden();
        renderCollection();
        showBloomModal(hasNewUnlock);
        
        // Notification
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Focus Bloom', {
                body: 'セッション完了！お疲れ様でした 🌸',
                icon: '🌸'
            });
        }
        
        // Auto start break
        timerState.isBreak = true;
        timerState.timeLeft = CONFIG[timerState.mode].break;
        setTimeout(() => startTimer(), 2000);
    } else {
        // Break complete - ready for next focus
        timerState.isBreak = false;
        timerState.timeLeft = CONFIG[timerState.mode].focus;
        updateDisplay();
    }
}

function showBloomModal(hasNewUnlock) {
    const modal = document.getElementById('bloom-modal');
    const icon = document.querySelector('.modal-icon');
    const title = document.querySelector('.modal h3');
    const text = document.querySelector('.modal p');
    
    if (hasNewUnlock) {
        const newFlower = FLOWERS
            .filter(f => f.threshold <= Storage.getData().totalSessions)
            .pop();
        icon.textContent = newFlower.emoji;
        title.textContent = `${newFlower.name}が咲きました！`;
        text.textContent = `おめでとう！新しい花を手に入れました。\n庭がさらに賑やかになりましたね。`;
    } else {
        icon.textContent = '🌸';
        title.textContent = 'セッション完了！';
        text.textContent = 'お疲れ様でした！\n庭にもう一輪花が咲きました。';
    }
    
    modal.classList.remove('hidden');
}

function hideModal() {
    document.getElementById('bloom-modal').classList.add('hidden');
}

function updateStats() {
    const data = Storage.getData();
    document.getElementById('session-count').textContent = data.totalSessions;
    document.getElementById('flower-count').textContent = data.sessions.length;
    document.getElementById('current-streak').textContent = data.currentStreak;
}

function renderGarden() {
    const data = Storage.getData();
    const garden = document.getElementById('garden');
    
    if (data.sessions.length === 0) {
        garden.innerHTML = `
            <p class="garden-empty">まだ花が咲いていません<br>最初のセッションを完了させましょう 🌱</p>
        `;
        return;
    }
    
    // Show recent flowers
    const recentSessions = data.sessions.slice(-20);
    const html = recentSessions.map(session => {
        const flower = getRandomFlowerForSession(data.unlockedFlowers);
        return `<div class="flower">${flower}</div>`;
    }).join('');
    
    garden.innerHTML = html;}

function getRandomFlowerForSession(unlockedFlowers) {
    // Weight flowers - prefer recently unlocked
    const weights = unlockedFlowers.map((_, i) => i + 1);
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let random = Math.random() * totalWeight;
    
    for (let i = unlockedFlowers.length - 1; i >= 0; i--) {
        random -= weights[i];
        if (random <= 0) return unlockedFlowers[i];
    }
    
    return unlockedFlowers[unlockedFlowers.length - 1];
}

function renderCollection() {
    const data = Storage.getData();
    const items = document.querySelectorAll('.collection-item');
    
    items.forEach(item => {
        const emoji = item.dataset.flower;
        if (data.unlockedFlowers.includes(emoji)) {
            item.classList.remove('locked');
            item.classList.add('unlocked');
            item.querySelector('.unlock-at').style.display = 'none';
        }
    });
}

function loadMode() {
    const savedMode = localStorage.getItem('focus_bloom_mode');
    if (savedMode && CONFIG[savedMode]) {
        timerState.mode = savedMode;
        document.querySelector(`input[value="${savedMode}"]`).checked = true;
        timerState.timeLeft = CONFIG[savedMode].focus;
    }
    
    // Save mode when changed
    document.querySelectorAll('input[name="mode"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            localStorage.setItem('focus_bloom_mode', e.target.value);
        });
    });
}

// PWA Service Worker
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
        .then(() => console.log('SW registered'))
        .catch(err => console.log('SW failed', err));
}

// Initialize
document.addEventListener('DOMContentLoaded', init);
