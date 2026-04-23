// Safely connect to socket — fallback if no server
let socket;
try {
    socket = io();
} catch(e) {
    socket = { on: () => {}, emit: () => {} };
}

// DOM
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const namesList = document.getElementById('namesList');
const leaderboardList = document.getElementById('leaderboardList');
const spinsLeftEl = document.getElementById('spinsLeft');
const celebrationOverlay = document.getElementById('celebrationOverlay');
const winnerNameDisplay = document.getElementById('winnerNameDisplay');
const closeCelebrationBtn = document.getElementById('closeCelebration');
const prizeGrid = document.getElementById('prizeGrid');

// State
let names = [];
let winners = [];
const MAX_WINNERS = 5;
let isSpinning = false;
let currentRotation = 0;

// Wheel color palette — dark rich greens + muted accent tones
const COLORS = [
    '#1e5c35', '#2d7a4a', '#3d9460', '#1a4a2e', '#245e3b',
    '#4aab6f', '#163d24', '#2a6640', '#356f4a', '#1c5230',
    '#4e9a68', '#22603a', '#39885a', '#184429', '#2b7048'
];

// ── Prize Grid ──
function renderPrizeGrid() {
    prizeGrid.innerHTML = '';
    const remaining = MAX_WINNERS - winners.length;

    for (let i = 0; i < MAX_WINNERS; i++) {
        const slot = document.createElement('div');
        slot.className = 'prize-slot';
        const slotIndex = i + 1; // 1-based

        if (i < remaining) {
            // Still available
            slot.classList.add('active');
            slot.innerHTML = `<span class="mountain-icon">⛰️</span>`;
        } else {
            // Already won
            slot.classList.add('won');
            slot.innerHTML = `<span class="prize-number" style="text-decoration:line-through;opacity:0.3">${String(slotIndex).padStart(2,'0')}</span>`;
        }
        prizeGrid.appendChild(slot);
    }
}

// ── Leaderboard ──
function renderLeaderboard() {
    leaderboardList.innerHTML = '';
    if (winners.length === 0) {
        leaderboardList.innerHTML = `<li style="border:none;background:none;justify-content:center;color:var(--text-dim);font-size:12px;letter-spacing:1px;">NO WINNERS YET</li>`;
        return;
    }
    winners.forEach((name, i) => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="rank">${String(i + 1).padStart(2,'0')}</span><span>${name.toUpperCase()}</span>`;
        leaderboardList.appendChild(li);
    });
}

// ── Spins counter ──
function renderSpins() {
    const left = MAX_WINNERS - winners.length;
    const leftStr = String(left).padStart(2, '0');
    const maxStr = String(MAX_WINNERS).padStart(2, '0');
    spinsLeftEl.textContent = `${leftStr} / ${maxStr}`;
}

// ── Participants ──
function renderParticipants() {
    namesList.innerHTML = '';
    names.forEach(name => {
        const chip = document.createElement('div');
        chip.className = 'name-chip';
        chip.textContent = name;
        namesList.appendChild(chip);
    });
}

function updateUI() {
    // renderParticipants();  // Removed participants bar
    renderLeaderboard();
    renderSpins();
    renderPrizeGrid();

    const canSpin = names.length > 0 && !isSpinning && winners.length < MAX_WINNERS;
    spinBtn.disabled = !canSpin;
}

// ── Wheel Drawing ──
function drawWheel() {
    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2;
    const radius = W / 2 - 4;

    ctx.clearRect(0, 0, W, H);

    if (names.length === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
        ctx.fillStyle = '#1A2E22';
        ctx.fill();
        ctx.strokeStyle = 'rgba(12,211,47,0.2)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = 'rgba(247,255,248,0.3)';
        ctx.font = '600 18px Inter';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Waiting for names...', cx, cy);
        return;
    }

    const sliceAngle = (2 * Math.PI) / names.length;

    for (let i = 0; i < names.length; i++) {
        const startAngle = i * sliceAngle;
        const endAngle = startAngle + sliceAngle;

        // Slice
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.fill();

        // Border line
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(12,211,47,0.25)';
        ctx.stroke();

        // Name text
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(startAngle + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(247,255,248,0.9)';
        ctx.font = `bold ${names.length > 10 ? 13 : 16}px Inter`;
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.shadowBlur = 5;

        const maxLen = 14;
        const displayName = names[i].length > maxLen ? names[i].slice(0, maxLen) + '…' : names[i];
        ctx.fillText(displayName.toUpperCase(), radius - 16, 5);
        ctx.restore();
    }

    // Center hub — layered gradient circles
    const hubGradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, 80);
    hubGradient.addColorStop(0, '#658D70');
    hubGradient.addColorStop(1, '#1C271F');

    ctx.beginPath();
    ctx.arc(cx, cy, 80, 0, 2 * Math.PI);
    ctx.fillStyle = hubGradient;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, 2 * Math.PI);
    ctx.fillStyle = '#1C271F';
    ctx.fill();

    ctx.strokeStyle = 'rgba(116,167,130,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
}

// Render tick dots around outer ring
function renderTicks() {
    const ring = document.querySelector('.wheel-outer-ring');
    ring.innerHTML = '';
    const count = 48;
    const r = 335; // half of 670

    for (let i = 0; i < count; i++) {
        const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
        const x = r + r * Math.cos(angle);
        const y = r + r * Math.sin(angle);
        const dot = document.createElement('div');
        dot.className = 'wheel-tick';
        dot.style.left = `${x - 4.5}px`;
        dot.style.top = `${y - 4.5}px`;
        dot.style.transform = 'none';
        ring.appendChild(dot);
    }
}

// ── Socket Events ──
socket.on('initial_state', (state) => {
    names = state.names || [];
    winners = state.winners || [];
    updateUI();
    drawWheel();
});

socket.on('new_name', (name) => {
    if (!names.includes(name) && !winners.includes(name)) {
        names.push(name);
        updateUI();
        drawWheel();
    }
});

// ── Spin Logic ──
function easeOutQuart(t) {
    return 1 - (--t) * t * t * t;
}

spinBtn.addEventListener('click', () => {
    if (names.length === 0 || isSpinning || winners.length >= MAX_WINNERS) return;

    isSpinning = true;
    updateUI();

    const spinDuration = 5500 + Math.random() * 2000;
    const spinSpd = Math.random() * 10 + 20;

    const sliceAngle = 360 / names.length;
    const winnerIndex = Math.floor(Math.random() * names.length);
    const sliceCenterAngle = (winnerIndex * sliceAngle) + (sliceAngle / 2);
    const targetRotation = (360 - sliceCenterAngle) + (spinSpd * 360);

    let startTime = null;

    function animate(currentTime) {
        if (!startTime) startTime = currentTime;
        const elapsed = currentTime - startTime;
        let progress = Math.min(elapsed / spinDuration, 1);

        const eased = easeOutQuart(progress);
        currentRotation = eased * targetRotation;
        canvas.style.transform = `rotate(${currentRotation}deg)`;

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            handleSpinEnd(winnerIndex);
        }
    }

    requestAnimationFrame(animate);
});

function handleSpinEnd(winnerIndex) {
    isSpinning = false;
    const winnerName = names[winnerIndex];

    winners.push(winnerName);
    names.splice(winnerIndex, 1);

    socket.emit('add_winner', winnerName);

    currentRotation = currentRotation % 360;
    canvas.style.transform = `rotate(${currentRotation}deg)`;

    showCelebration(winnerName);
    updateUI();
    drawWheel();
}

function showCelebration(name) {
    winnerNameDisplay.textContent = name;
    celebrationOverlay.classList.remove('hidden');

    const duration = 3500;
    const end = Date.now() + duration;

    const interval = setInterval(() => {
        if (Date.now() > end) return clearInterval(interval);
        const t = (end - Date.now()) / duration;
        const count = 40 * t;
        confetti({ particleCount: count, angle: 60, spread: 55, origin: { x: 0.1, y: 0.6 }, colors: ['#FAFE58','#11D039','#74A782'] });
        confetti({ particleCount: count, angle: 120, spread: 55, origin: { x: 0.9, y: 0.6 }, colors: ['#FAFE58','#11D039','#74A782'] });
    }, 200);
}

closeCelebrationBtn.addEventListener('click', () => {
    celebrationOverlay.classList.add('hidden');
});

// ── Testing helpers ──
window.addTestName = (name) => {
    if (!names.includes(name) && !winners.includes(name)) {
        names.push(name);
        updateUI();
        drawWheel();
    }
};

// ── Init ──
renderTicks();
drawWheel();
updateUI();