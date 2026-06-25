// ==================== CONFIGURATION ====================
const API_URL = 'http://localhost:3000/api/data';
let data = createInitialData();
let timerInterval = null;
let currentScoringProgramId = null;

function createInitialData() {
    return {
        teams: {
            AURA: { points: 125 },
            HORIZON: { points: 180 },
            ELEVAND: { points: 95 }
        },
        programs: [
            {
                id: 'prog-1',
                name: 'Live Painting',
                participants: [
                    { id: 'p-1', name: 'Ariana Tate', team: 'AURA', points: 18 },
                    { id: 'p-2', name: 'Milo Grant', team: 'HORIZON', points: 24 }
                ],
                completed: false
            },
            {
                id: 'prog-2',
                name: 'Digital Art',
                participants: [
                    { id: 'p-3', name: 'Leila Brook', team: 'ELEVAND', points: 20 },
                    { id: 'p-4', name: 'Noah Inoue', team: 'HORIZON', points: 22 }
                ],
                completed: false
            }
        ],
        registrationOpen: false,
        registrationEndTime: null,
        lastUpdated: Date.now()
    };
}

function createId(prefix = 'id') {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.position = 'fixed';
    toast.style.bottom = '20px';
    toast.style.right = '20px';
    toast.style.padding = '14px 18px';
    toast.style.borderRadius = '16px';
    toast.style.fontSize = '14px';
    toast.style.color = '#fff';
    toast.style.zIndex = 9999;
    toast.style.boxShadow = '0 20px 45px rgba(0,0,0,0.25)';
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 220ms ease, transform 220ms ease';

    if (type === 'error') {
        toast.style.background = 'rgba(220,38,38,0.92)';
    } else if (type === 'success') {
        toast.style.background = 'rgba(16,185,129,0.92)';
    } else {
        toast.style.background = 'rgba(30,58,138,0.92)';
    }

    document.body.appendChild(toast);
    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(-2px)';
    });

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(2px)';
        setTimeout(() => document.body.removeChild(toast), 300);
    }, 3200);
}

async function saveData() {
    data.lastUpdated = Date.now();
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();
        if (!result.success) {
            console.error('Server rejected save operation:', result.message);
            showToast('Server rejected changes', 'error');
        }
    } catch (error) {
        console.error('Network error while saving data:', error);
        showToast('Network error: Failed to sync with server', 'error');
    }
}

async function loadData() {
    try {
        const response = await fetch(API_URL);
        const remoteData = await response.json();

        if (!remoteData || typeof remoteData !== 'object' || Array.isArray(remoteData) || !Array.isArray(remoteData.programs)) {
            data = createInitialData();
            await saveData();
        } else {
            const base = createInitialData();
            data = {
                ...base,
                ...remoteData,
                teams: { ...base.teams, ...(remoteData.teams || {}) },
                programs: Array.isArray(remoteData.programs) ? remoteData.programs : base.programs
            };
        }

        data.programs = data.programs.map(program => ({
            id: program.id || createId('prog'),
            name: program.name || 'Untitled Program',
            completed: !!program.completed,
            participants: Array.isArray(program.participants)
                ? program.participants.map(participant => ({
                    id: participant.id || createId('part'),
                    name: participant.name || 'Anonymous',
                    team: participant.team || 'AURA',
                    points: typeof participant.points === 'number' ? participant.points : 0
                }))
                : []
        }));

        updateUI();
        updateControllerUI();
    } catch (error) {
        console.error('Network error while reading database:', error);
        showToast('Could not retrieve dashboard data from server', 'error');
        data = createInitialData();
        await saveData();
        updateUI();
        updateControllerUI();
    }
}

function setupCrossTabSync() {
    setInterval(async () => {
        try {
            const response = await fetch(API_URL);
            const parsed = await response.json();
            if (parsed.lastUpdated > data.lastUpdated) {
                data = parsed;
                updateUI();
                updateControllerUI();
            }
        } catch (e) {
            console.warn('Background database polling failed:', e.message || e);
        }
    }, 4000);
}

window.onload = async function() {
    if (typeof initTailwind === 'function') initTailwind();
    await loadData();
    setupCrossTabSync();
    const regForm = document.getElementById('registration-form');
    if (regForm) {
        regForm.addEventListener('submit', handleRegistration);
    }

    if (data.registrationOpen && data.registrationEndTime) {
        const remaining = data.registrationEndTime - Date.now();
        if (remaining > 0) {
            timerInterval = setInterval(checkTimer, 1000);
        } else {
            data.registrationOpen = false;
            data.registrationEndTime = null;
            await saveData();
            updateUI();
        }
    }
};

function updateUI() {
    updateRegistrationUI();
    renderPrograms();
    renderLeaderboard();
    renderTeamCards();
    renderProgramOptions();
    renderAdminPrograms();
    renderIndividualSelect();
}

function updateControllerUI() {
    const statusText = document.getElementById('controller-reg-status');
    const statusCountdown = document.getElementById('controller-countdown');
    const isOpen = data.registrationOpen;

    if (statusText) statusText.textContent = isOpen ? 'OPEN' : 'CLOSED';
    if (statusCountdown) {
        statusCountdown.textContent = isOpen && data.registrationEndTime
            ? formatCountdown(data.registrationEndTime - Date.now())
            : '';
    }
}

function renderPrograms() {
    const programCount = document.getElementById('program-count');
    const programsGrid = document.getElementById('programs-grid');
    if (programCount) programCount.textContent = `${data.programs.length} Programs`;
    if (!programsGrid) return;

    programsGrid.innerHTML = data.programs.map(program => {
        const participants = program.participants.length;
        return `
            <article class="glass rounded-3xl p-6 border border-white/10">
                <div class="flex items-center justify-between mb-4">
                    <div>
                        <h3 class="font-semibold text-xl">${program.name}</h3>
                        <p class="text-xs text-zinc-500 mt-1">${participants} participant${participants === 1 ? '' : 's'}</p>
                    </div>
                    <span class="text-xs ${program.completed ? 'text-emerald-400' : 'text-zinc-400'} uppercase tracking-[1px]">${program.completed ? 'Completed' : 'Live'}</span>
                </div>
                <div class="text-sm text-zinc-400">Team registrations:</div>
                <div class="mt-3 grid grid-cols-3 gap-3 text-center text-xs font-semibold text-white">
                    ${['AURA','HORIZON','ELEVAND'].map(team => {
                        const count = program.participants.filter(p => p.team === team).length;
                        return `<div class="rounded-2xl bg-white/5 py-3">${team}<div class="mt-1 text-2xl">${count}</div></div>`;
                    }).join('')}
                </div>
            </article>
        `;
    }).join('');
}

function renderLeaderboard() {
    const leaderboardBody = document.getElementById('leaderboard-body');
    const participants = {};

    data.programs.forEach(program => {
        program.participants.forEach(participant => {
            if (!participants[participant.id]) {
                participants[participant.id] = {
                    id: participant.id,
                    name: participant.name,
                    team: participant.team,
                    points: 0,
                    programs: 0
                };
            }
            participants[participant.id].points += participant.points;
            participants[participant.id].programs += 1;
        });
    });

    const leaderboard = Object.values(participants).sort((a, b) => b.points - a.points).slice(0, 10);

    if (!leaderboardBody) return;
    if (leaderboard.length === 0) {
        leaderboardBody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-zinc-500">No registered participants yet.</td></tr>';
        return;
    }

    leaderboardBody.innerHTML = leaderboard.map((participant, index) => `
        <tr>
            <td class="px-4 py-4">#${index + 1}</td>
            <td class="px-4 py-4">${participant.name}</td>
            <td class="px-4 py-4">${participant.team}</td>
            <td class="px-4 py-4 text-center">${participant.programs}</td>
            <td class="px-4 py-4 text-right">${participant.points}</td>
        </tr>
    `).join('');
}

function renderTeamCards() {
    const totalPointsEl = document.getElementById('total-points');
    const teams = data.teams;
    const totalPoints = Object.values(teams).reduce((sum, team) => sum + (team.points || 0), 0) || 1;

    if (totalPointsEl) totalPointsEl.textContent = `${totalPoints}`;

    const teamMetadata = [
        { id: 'AURA', pointsId: 'aura-points', barId: 'aura-bar', rankId: 'aura-rank', percentId: 'aura-percent', percent2: 'aura-percent2', bar2: 'aura-bar2', color: 'violet' },
        { id: 'HORIZON', pointsId: 'horizon-points', barId: 'horizon-bar', rankId: 'horizon-rank', percentId: 'horizon-percent', percent2: 'horizon-percent2', bar2: 'horizon-bar2', color: 'sky' },
        { id: 'ELEVAND', pointsId: 'elevand-points', barId: 'elevand-bar', rankId: 'elevand-rank', percentId: 'elevand-percent', percent2: 'elevand-percent2', bar2: 'elevand-bar2', color: 'amber' }
    ];

    const ranks = Object.entries(teams)
        .map(([teamId, team]) => ({ id: teamId, points: team.points || 0 }))
        .sort((a, b) => b.points - a.points);

    teamMetadata.forEach(info => {
        const team = teams[info.id] || { points: 0 };
        const share = Math.round(((team.points || 0) / totalPoints) * 100);
        const rank = ranks.findIndex(entry => entry.id === info.id) + 1;

        const pointsEl = document.getElementById(info.pointsId);
        const rankEl = document.getElementById(info.rankId);
        const percentEl = document.getElementById(info.percentId);
        const percent2El = document.getElementById(info.percent2);
        const barEl = document.getElementById(info.barId);
        const bar2El = document.getElementById(info.bar2);

        if (pointsEl) pointsEl.textContent = `${team.points || 0}`;
        if (rankEl) rankEl.textContent = `#${rank}`;
        if (percentEl) percentEl.textContent = `${share}%`;
        if (percent2El) percent2El.textContent = `${share}`;
        if (barEl) barEl.style.width = `${Math.max(10, share)}%`;
        if (bar2El) bar2El.style.width = `${Math.max(10, share)}%`;
    });
}

function renderProgramOptions() {
    const regProgramSelect = document.getElementById('reg-program');
    if (!regProgramSelect) return;

    regProgramSelect.innerHTML = '<option value="">Select a program...</option>' + data.programs.map(program => `
        <option value="${program.id}">${program.name}</option>
    `).join('');
}

function updateRegistrationUI() {
    const regBanner = document.getElementById('reg-banner');
    const regStatusText = document.getElementById('reg-status-text');
    const regStatusIcon = document.getElementById('reg-status-icon');
    const countdownContainer = document.getElementById('countdown-container');
    const countdownTimer = document.getElementById('countdown-timer');
    const isOpen = data.registrationOpen && data.registrationEndTime && data.registrationEndTime > Date.now();

    if (regBanner) {
        regBanner.className = `mb-8 px-5 py-4 rounded-2xl flex items-center justify-between text-sm border ${isOpen ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-200' : 'border-white/10 bg-white/5 text-zinc-300'}`;
        regBanner.innerHTML = isOpen
            ? '<div><strong>Registration is OPEN</strong> — submit your candidate details now.</div>'
            : '<div><strong>Registration is CLOSED</strong> — the controller must open the portal.</div>';
    }

    if (regStatusText) regStatusText.textContent = isOpen ? 'OPEN' : 'CLOSED';
    if (regStatusIcon) regStatusIcon.className = `w-14 h-14 flex items-center justify-center rounded-2xl ${isOpen ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`;
    if (countdownContainer) countdownContainer.classList.toggle('hidden', !isOpen);
    if (countdownTimer) countdownTimer.textContent = isOpen ? formatCountdown(data.registrationEndTime - Date.now()) : '00:00:00';
}

function renderAdminPrograms() {
    const adminProgramsList = document.getElementById('admin-programs-list');
    if (!adminProgramsList) return;

    adminProgramsList.innerHTML = data.programs.map(program => `
        <div class="bg-white/5 border border-white/10 rounded-3xl p-4">
            <div class="flex items-center justify-between gap-4">
                <div>
                    <div class="text-xs text-zinc-400 mb-2">Program</div>
                    <div class="font-semibold">${program.name}</div>
                </div>
                <div class="text-right text-xs text-zinc-400">${program.completed ? 'Completed' : 'Live'}</div>
            </div>
            <div class="mt-3 flex items-center justify-between text-sm text-zinc-400">
                <span>${program.participants.length} participants</span>
                <button onclick="openScoringModal('${program.id}')" class="px-3 py-2 rounded-2xl bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20">Open Scoring</button>
            </div>
        </div>
    `).join('');
}

function renderIndividualSelect() {
    const individualSelect = document.getElementById('individual-select');
    if (!individualSelect) return;

    const entries = data.programs.flatMap(program =>
        program.participants.map(participant => ({
            id: participant.id,
            label: `${participant.name} (${participant.team})`
        }))
    );

    individualSelect.innerHTML = '<option value="">Select participant</option>' + entries.map(item => `
        <option value="${item.id}">${item.label}</option>
    `).join('');
}

function handleRegistration(event) {
    if (event && event.preventDefault) event.preventDefault();
    if (!data.registrationOpen || !data.registrationEndTime || data.registrationEndTime <= Date.now()) {
        showToast('Registration is closed right now.', 'error');
        return;
    }

    const programId = document.getElementById('reg-program')?.value;
    const team = document.getElementById('reg-team')?.value;
    const nameInput = document.getElementById('reg-name');
    const name = nameInput?.value.trim();

    if (!programId || !team || !name) {
        showToast('Please complete the registration form.', 'error');
        return;
    }

    const program = data.programs.find(item => item.id === programId);
    if (!program) {
        showToast('Selected program is not valid.', 'error');
        return;
    }

    program.participants.push({
        id: createId('part'),
        name,
        team,
        points: 0
    });

    nameInput.value = '';
    saveData();
    updateUI();
    showToast('Registration submitted successfully!', 'success');
}

function formatCountdown(milliseconds) {
    if (milliseconds <= 0) return '00:00:00';
    const totalSeconds = Math.floor(milliseconds / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

function checkTimer() {
    if (!data.registrationOpen || !data.registrationEndTime) {
        clearInterval(timerInterval);
        timerInterval = null;
        updateUI();
        return;
    }

    const remaining = data.registrationEndTime - Date.now();
    if (remaining <= 0) {
        data.registrationOpen = false;
        data.registrationEndTime = null;
        clearInterval(timerInterval);
        timerInterval = null;
        saveData();
        updateUI();
        showToast('Registration has closed.', 'info');
        return;
    }

    const countdownTimer = document.getElementById('countdown-timer');
    if (countdownTimer) countdownTimer.textContent = formatCountdown(remaining);
    const controllerCountdown = document.getElementById('controller-countdown');
    if (controllerCountdown) controllerCountdown.textContent = formatCountdown(remaining);
}

function startRegistrationTimer() {
    const minutes = parseInt(document.getElementById('timer-minutes')?.value, 10);
    if (!minutes || minutes <= 0) {
        showToast('Enter a valid duration in minutes.', 'error');
        return;
    }

    data.registrationOpen = true;
    data.registrationEndTime = Date.now() + minutes * 60000;
    saveData();
    updateUI();
    updateControllerUI();

    clearInterval(timerInterval);
    timerInterval = setInterval(checkTimer, 1000);
    showToast('Registration opened for ' + minutes + ' minutes.', 'success');
}

function manualOpenRegistration() {
    data.registrationOpen = true;
    data.registrationEndTime = Date.now() + 30 * 60000;
    saveData();
    updateUI();
    updateControllerUI();
    clearInterval(timerInterval);
    timerInterval = setInterval(checkTimer, 1000);
    showToast('Registration forced open for 30 minutes.', 'success');
}

function manualCloseRegistration() {
    data.registrationOpen = false;
    data.registrationEndTime = null;
    saveData();
    updateUI();
    updateControllerUI();
    clearInterval(timerInterval);
    timerInterval = null;
    showToast('Registration closed manually.', 'info');
}

function adjustTeamPoints(team, value) {
    if (!data.teams[team]) {
        showToast('Unknown team selected.', 'error');
        return;
    }
    data.teams[team].points = (data.teams[team].points || 0) + Number(value || 0);
    saveData();
    updateUI();
    showToast(`${team} points updated.`, 'success');
}

function addNewProgram() {
    const name = document.getElementById('new-program-name')?.value.trim();
    if (!name) {
        showToast('Enter a valid program name.', 'error');
        return;
    }
    data.programs.push({
        id: createId('prog'),
        name,
        participants: [],
        completed: false
    });
    document.getElementById('new-program-name').value = '';
    saveData();
    updateUI();
    showToast('New program added.', 'success');
}

function adjustIndividualPoints() {
    const participantId = document.getElementById('individual-select')?.value;
    const value = parseInt(document.getElementById('individual-adjust-value')?.value, 10);
    if (!participantId || Number.isNaN(value)) {
        showToast('Select a participant and enter a valid value.', 'error');
        return;
    }

    let updated = false;
    data.programs.forEach(program => {
        program.participants.forEach(participant => {
            if (participant.id === participantId) {
                participant.points = (participant.points || 0) + value;
                updated = true;
                if (data.teams[participant.team]) {
                    data.teams[participant.team].points = (data.teams[participant.team].points || 0) + value;
                }
            }
        });
    });

    if (!updated) {
        showToast('Participant not found.', 'error');
        return;
    }

    saveData();
    updateUI();
    showToast('Participant points updated.', 'success');
}

function openControllerModal() {
    document.getElementById('password-input').value = '';
    document.getElementById('password-error').classList.add('hidden');
    document.getElementById('password-modal')?.classList.remove('hidden');
}

function closeControllerModal() {
    const modal = document.getElementById('controller-modal');
    if (modal) modal.classList.add('hidden');
}

function openScoringModal(programId) {
    currentScoringProgramId = programId;
    const program = data.programs.find(item => item.id === programId);
    if (!program) return;

    document.getElementById('scoring-program-name').textContent = program.name;
    document.getElementById('scoring-participant-count').textContent = `${program.participants.length} registered`;
    document.getElementById('scoring-participants-body').innerHTML = program.participants.map(participant => `
        <tr>
            <td class="px-4 py-3">${participant.name}</td>
            <td class="px-4 py-3">${participant.team}</td>
            <td class="px-4 py-3 text-center">-</td>
            <td class="px-4 py-3 text-center">-</td>
            <td class="px-4 py-3 text-right">${participant.points}</td>
            <td class="px-4 py-3 text-right"><button onclick="adjustIndividualPoints()" class="text-xs text-indigo-400">Update</button></td>
        </tr>
    `).join('');

    document.getElementById('scoring-modal')?.classList.remove('hidden');
}

function closeScoringModal() {
    document.getElementById('scoring-modal')?.classList.add('hidden');
}

function markProgramCompleted() {
    if (!currentScoringProgramId) return;
    const program = data.programs.find(item => item.id === currentScoringProgramId);
    if (!program) return;
    program.completed = true;
    saveData();
    updateUI();
    closeScoringModal();
    showToast('Program marked completed.', 'success');
}

function verifyPassword() {
    const password = document.getElementById('password-input')?.value;
    const error = document.getElementById('password-error');
    if (password === '9526066386') {
        if (error) error.classList.add('hidden');
        document.getElementById('password-modal')?.classList.add('hidden');
        document.getElementById('controller-modal')?.classList.remove('hidden');
    } else {
        if (error) error.classList.remove('hidden');
    }
}

function closePasswordModal() {
    document.getElementById('password-modal')?.classList.add('hidden');
}

function resetAllData() {
    if (!confirm('Reset all dashboard data and restore defaults?')) return;
    data = createInitialData();
    saveData();
    updateUI();
    showToast('All data reset to defaults.', 'success');
}

window.openControllerModal = openControllerModal;
window.closeControllerModal = closeControllerModal;
window.startRegistrationTimer = startRegistrationTimer;
window.manualOpenRegistration = manualOpenRegistration;
window.manualCloseRegistration = manualCloseRegistration;
window.adjustTeamPoints = adjustTeamPoints;
window.addNewProgram = addNewProgram;
window.adjustIndividualPoints = adjustIndividualPoints;
window.openScoringModal = openScoringModal;
window.closeScoringModal = closeScoringModal;
window.markProgramCompleted = markProgramCompleted;
window.verifyPassword = verifyPassword;
window.closePasswordModal = closePasswordModal;
window.resetAllData = resetAllData;
window.handleRegistration = handleRegistration;
window.updateUI = updateUI;