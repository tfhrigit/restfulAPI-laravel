const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const menu = document.getElementById('menu');
const hud = document.getElementById('hud');
const gameArea = document.getElementById('game-area');
const instructionOverlay = document.getElementById('instruction-overlay');
const signinOverlay = document.getElementById('signin-overlay');
const signupOverlay = document.getElementById('signup-overlay');
const countdownOverlay = document.getElementById('countdown-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const gameOverScreen = document.getElementById('game-over');
const crosshair = document.getElementById('crosshair');
const gunWrapper = document.getElementById('gun-wrapper');

const guestControls = document.getElementById('guest-controls');
const userControls = document.getElementById('user-controls');
const authUsernameEl = document.getElementById('auth-username');
const signinSubmitBtn = document.getElementById('signin-submit-btn');
const signupSubmitBtn = document.getElementById('signup-submit-btn');
const signoutBtn = document.getElementById('signout-btn');

const levelSelect = document.getElementById('level-select');
const startBtn = document.getElementById('start-btn');
const instructionBtn = document.getElementById('instruction-btn');
const closeInstructionBtn = document.getElementById('close-instruction');
const continueBtn = document.getElementById('continue-btn');
const saveScoreBtn = document.getElementById('save-score-btn');
const restartBtn = document.getElementById('restart-btn');

const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const displayUsernameEl = document.getElementById('display-username');
const countdownText = document.getElementById('countdown-text');
const finalScoreEl = document.getElementById('final-score');
const resultUsernameEl = document.getElementById('result-username');
const leaderboardList = document.getElementById('leaderboard-list');

let score = 0;
let timeLeft = 0;
let gameActive = false;
let isPaused = false;
let targets = [];
let username = "";
let gameInterval;
let spawnInterval;
let currentGun = 'pistol';

const API_BASE = 'http://127.0.0.1:8000/api/v1';
const GAME_SLUG = 'demo-game-1';

function getCookie(name) {
    const localToken = localStorage.getItem('auth_token');
    if (localToken) return localToken;

    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
    return null;
}

class Target {
    constructor(type = 'target1') {
        this.radius = 40;
        const padding = this.radius + 15;
        this.x = Math.random() * (canvas.width - padding * 2) + padding;
        this.y = Math.random() * (canvas.height - padding * 2) + padding;
        this.type = type;
        this.opacity = 0;
        this.age = 0;
        this.state = 'fadeIn';
        
        const levelSel = typeof levelSelect !== 'undefined' && levelSelect ? levelSelect.value : 'easy';
        if (levelSel === 'easy') this.lifetime = 5000;
        else if (levelSel === 'medium') this.lifetime = 4000;
        else this.lifetime = 3000;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.opacity);

        if (this.type === 'target1') {
            const colors = ['#fff', '#000', '#0099ff', '#ff3333', '#fff200'];
            const radiuses = [this.radius, this.radius * 0.8, this.radius * 0.6, this.radius * 0.4, this.radius * 0.2];
            radiuses.forEach((r, i) => {
                ctx.beginPath();
                ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
                ctx.fillStyle = colors[i % colors.length];
                ctx.fill();
                ctx.strokeStyle = "#333";
                ctx.lineWidth = 1;
                ctx.stroke();
            });
        } else if (this.type === 'target2') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = "white";
            ctx.fill();
            ctx.strokeStyle = "#333";
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.7, 0, Math.PI * 2);
            ctx.fillStyle = "cyan";
            ctx.fill();

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = "red";
            ctx.fill();

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.15, 0, Math.PI * 2);
            ctx.fillStyle = "gold";
            ctx.fill();
        } else {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = "red";
            ctx.fill();
            ctx.strokeStyle = "black";
            ctx.lineWidth = 4;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = "white";
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = "red";
            ctx.fill();

            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.1, 0, Math.PI * 2);
            ctx.fillStyle = "black";
            ctx.fill();
        }

        ctx.restore();
        this.age += 16;
        if (this.state === 'fadeIn') {
            this.opacity += 0.05;
            if (this.opacity >= 1) {
                this.opacity = 1;
                this.state = 'visible';
            }
        } else if (this.state === 'visible') {
            if (this.age > this.lifetime) {
                this.state = 'fadeOut';
            }
        } else if (this.state === 'fadeOut') {
            this.opacity -= 0.05;
        }
    }
}

let isUserLoggedIn = false;

async function checkAuth() {
    const token = getCookie('auth_token');
    if (!token) {
        updateAuthUI(null);
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/auth/user`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
            const data = await response.json();
            updateAuthUI(data.user);
        } else {
            localStorage.removeItem('auth_token');
            updateAuthUI(null);
        }
    } catch (e) {
        console.error("Auth check failed", e);
    }
}

function updateAuthUI(user) {
    if (user) {
        isUserLoggedIn = true;
        username = user.username;
        guestControls.classList.add('hidden');
        userControls.classList.remove('hidden');
        authUsernameEl.innerText = user.username;
        displayUsernameEl.innerText = user.username;
        startBtn.disabled = !levelSelect.value;
    } else {
        isUserLoggedIn = false;
        username = "Guest";
        guestControls.classList.remove('hidden');
        userControls.classList.add('hidden');
        displayUsernameEl.innerText = "Guest";
        startBtn.disabled = true;
    }
}

document.getElementById('show-signin-btn').addEventListener('click', () => signinOverlay.classList.remove('hidden'));
document.getElementById('show-signup-btn').addEventListener('click', () => signupOverlay.classList.remove('hidden'));
document.getElementById('close-signin-btn').addEventListener('click', () => signinOverlay.classList.add('hidden'));
document.getElementById('close-signup-btn').addEventListener('click', () => signupOverlay.classList.add('hidden'));
document.getElementById('to-signup').addEventListener('click', () => {
    signinOverlay.classList.add('hidden');
    signupOverlay.classList.remove('hidden');
});
document.getElementById('to-signin').addEventListener('click', () => {
    signupOverlay.classList.add('hidden');
    signinOverlay.classList.remove('hidden');
});

document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target');
        const input = document.getElementById(targetId);
        if (input.type === 'password') {
            input.type = 'text';
            btn.innerText = '🔐';
        } else {
            input.type = 'password';
            btn.innerText = '👁️‍🗨️';
        }
    });
});

signinSubmitBtn.addEventListener('click', async () => {
    const u = document.getElementById('signin-username').value;
    const p = document.getElementById('signin-password').value;
    if (!u || !p) return alert("Semua kolom harus diisi!");

    try {
        const response = await fetch(`${API_BASE}/auth/signin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: u, password: p })
        });
        const data = await response.json();
        if (response.ok) {
            localStorage.setItem('auth_token', data.token);
            signinOverlay.classList.add('hidden');
            checkAuth();
        } else {
            alert(data.message || "Login Gagal");
        }
    } catch (e) { alert("Error connecting to API"); }
});

signupSubmitBtn.addEventListener('click', async () => {
    const u = document.getElementById('signup-username').value;
    const p = document.getElementById('signup-password').value;
    if (!u || !p) return alert("Semua kolom harus diisi!");

    try {
        const response = await fetch(`${API_BASE}/auth/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: u, password: p })
        });
        const data = await response.json();
        if (response.ok) {
            localStorage.setItem('auth_token', data.token);
            signupOverlay.classList.add('hidden');
            checkAuth();
        } else {
            alert(data.message || "Registrasi Gagal");
        }
    } catch (e) { alert("Error connecting to API"); }
});

signoutBtn.addEventListener('click', async () => {
    const token = getCookie('auth_token');
    await fetch(`${API_BASE}/auth/signout`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    localStorage.removeItem('auth_token');
    checkAuth();
});

instructionBtn.addEventListener('click', () => instructionOverlay.classList.remove('hidden'));
closeInstructionBtn.addEventListener('click', () => instructionOverlay.classList.add('hidden'));

levelSelect.addEventListener('change', () => {
    startBtn.disabled = !isUserLoggedIn || !levelSelect.value;
});

checkAuth();

startBtn.addEventListener('click', preStart);

function preStart() {
    if (!isUserLoggedIn) {
        alert('Tolong Login dulu bro!');
        return;
    }

    menu.classList.add('hidden');
    hud.classList.remove('hidden');
    gameArea.classList.remove('hidden');

    displayUsernameEl.innerText = username;

    const level = levelSelect.value || 'easy';
    if (level === 'easy') timeLeft = 50;
    else if (level === 'medium') timeLeft = 35;
    else timeLeft = 25;

    updateTimerDisplay();

    currentGun = document.querySelector('input[name="gun"]:checked').value;
    updateGunSVG();

    runCountdown(3, startGame);
}

function updateGunSVG() {
    const gunFpsEl = document.getElementById('gun-fps');
    gunFpsEl.classList.remove('pistol', 'rifle');
    gunFpsEl.classList.add(currentGun);
}

function runCountdown(seconds, callback) {
    countdownOverlay.classList.remove('hidden');
    let count = seconds;
    countdownText.innerText = count;

    const interval = setInterval(() => {
        count--;
        if (count > 0) {
            countdownText.innerText = count;
        } else {
            clearInterval(interval);
            countdownOverlay.classList.add('hidden');
            callback();
        }
    }, 1000);
}

function startGame() {
    score = 0;
    scoreEl.innerText = score;
    gameActive = true;
    isPaused = false;
    targets = [];

    for (let i = 0; i < 3; i++) spawnTarget();

    gameInterval = setInterval(() => {
        if (!isPaused) {
            timeLeft--;
            updateTimerDisplay();
            if (timeLeft <= 0) endGame();
        }
    }, 1000);

    spawnInterval = setInterval(() => {
        if (!isPaused) spawnTarget();
    }, 3000);

    animate();
}

function spawnTarget() {
    const targetType = document.querySelector('input[name="target"]:checked').value;
    targets.push(new Target(targetType));
}

function updateTimerDisplay() {
    const mins = Math.floor(Math.max(0, timeLeft) / 60);
    const secs = Math.max(0, timeLeft) % 60;
    timerEl.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

window.addEventListener('mousemove', (e) => {
    if (!gameActive) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    crosshair.style.left = `${x}px`;
    crosshair.style.top = `${y}px`;

    const gunX = (x / canvas.width - 0.5) * 60;
    gunWrapper.style.transform = `translateX(calc(-50% + ${gunX}px))`;
});

canvas.addEventListener('mousedown', (e) => {
    if (!gameActive || isPaused) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    let hit = false;
    for (let i = targets.length - 1; i >= 0; i--) {
        const target = targets[i];
        const dist = Math.hypot(mouseX - target.x, mouseY - target.y);
        if (dist < target.radius) {
            score += 10;
            scoreEl.innerText = score;
            targets.splice(i, 1);
            hit = true;
            break;
        }
    }

    if (!hit) {
        timeLeft -= 5;
        updateTimerDisplay();
        flashScreen('rgba(255, 0, 0, 0.3)');
    } else {
        flashScreen('rgba(255, 255, 255, 0.2)');
    }
});

function flashScreen(color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setTimeout(() => { }, 50);
    ctx.restore();
}

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && gameActive) {
        swapGun();
    }
    if (e.code === 'Escape' && gameActive) {
        togglePause();
    }
});

function swapGun() {
    gunWrapper.classList.add('gun-swap-anim');
    setTimeout(() => {
        currentGun = currentGun === 'pistol' ? 'rifle' : 'pistol';
        document.querySelector(`input[name="gun"][value="${currentGun}"]`).checked = true;
        updateGunSVG();
        gunWrapper.classList.remove('gun-swap-anim');
    }, 300);
}

function togglePause() {
    isPaused = !isPaused;
    if (isPaused) {
        pauseOverlay.classList.remove('hidden');
    } else {
        pauseOverlay.classList.add('hidden');
        runCountdown(3, () => {});
    }
}

continueBtn.addEventListener('click', () => {
    pauseOverlay.classList.add('hidden');
    runCountdown(3, () => {
        isPaused = false;
    });
});

function endGame() {
    gameActive = false;
    clearInterval(gameInterval);
    clearInterval(spawnInterval);

    gameOverScreen.classList.remove('hidden');
    finalScoreEl.innerText = score;
    resultUsernameEl.innerText = username;
}

function animate() {
    if (!gameActive) return;
    if (!isPaused) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = targets.length - 1; i >= 0; i--) {
            if (targets[i].state === 'fadeOut' && targets[i].opacity <= 0) {
                targets.splice(i, 1);
            }
        }
        targets.forEach(t => t.draw());
    }
    requestAnimationFrame(animate);
}

saveScoreBtn.addEventListener('click', async () => {
    const history = JSON.parse(localStorage.getItem('match_history') || '[]');
    history.push({ username, score, timestamp: new Date().toISOString() });
    localStorage.setItem('match_history', JSON.stringify(history));

    renderLeaderboard();
    saveScoreBtn.innerText = "Saved Locally! ✅";
    saveScoreBtn.disabled = true;

    const token = getCookie('auth_token');
    if (!token) {
        console.warn('Gak ada token, skor cuma disimpen di lokal (browser) aja bro.');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/games/${GAME_SLUG}/scores`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ score })
        });

        if (response.ok) {
            console.log('Skor berhasil dikirim ke Server! 🚀');
            saveScoreBtn.innerText = "Synced to Server! 🚀";
        } else {
            const data = await response.json();
            console.error('Sinkronisasi gagal:', data.message || response.statusText);
        }
    } catch (e) {
        console.error('Network error pas mau sinkron backend:', e);
    }
});

restartBtn.addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    menu.classList.remove('hidden');
    hud.classList.add('hidden');
    gameArea.classList.add('hidden');
    saveScoreBtn.disabled = false;
    saveScoreBtn.innerText = "Save Score";
});

const clearAllBtn = document.getElementById('clear-all-btn');
clearAllBtn.addEventListener('click', () => {
    if (confirm('Yakin mau hapus semua riwayat skor?')) {
        localStorage.removeItem('match_history');
        renderLeaderboard();
    }
});

function renderLeaderboard() {
    const history = JSON.parse(localStorage.getItem('match_history') || '[]');
    const sortBy = document.getElementById('sort-leaderboard').value;

    if (sortBy === 'score') history.sort((a, b) => b.score - a.score);
    else history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    leaderboardList.innerHTML = history.slice(0, 10).map((item, index) => `
        <div class="leaderboard-item">
            <div class="leaderboard-info">
                <b>${item.username}</b>
                <p>Score : ${item.score}</p>
            </div>
            <div class="leaderboard-actions">
                <button class="btn-detail" onclick="alert('Score from: ${new Date(item.timestamp).toLocaleString()}')">Detail</button>
                <button class="btn-delete" onclick="deleteHistoryItem(${index})">Delete</button>
            </div>
        </div>
    `).join('') || '<p style="text-align:center; color:#666; margin-top:20px;">No match history</p>';
}

function deleteHistoryItem(index) {
    const history = JSON.parse(localStorage.getItem('match_history') || '[]');
    const sortBy = document.getElementById('sort-leaderboard').value;
    if (sortBy === 'score') history.sort((a, b) => b.score - a.score);
    else history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (confirm('Yakin mau hapus skor ini bro?')) {
        history.splice(index, 1);
        localStorage.setItem('match_history', JSON.stringify(history));
        renderLeaderboard();
    }
}

document.getElementById('sort-leaderboard').addEventListener('change', renderLeaderboard);

renderLeaderboard();