checkAuth();

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const res = await fetch(`${API_URL}/users/dashboard`, {
            headers: getAuthHeaders()
        });
        
        if (res.status === 401) {
            logout();
            return;
        }

        const data = await res.json();
        
        // --- Welcome & Quick Stats ---
        document.getElementById('welcome-msg').textContent = `Welcome back, ${data.name}!`;
        document.getElementById('qs-ats').textContent = data.atsScore || 0;
        document.getElementById('qs-interviews').textContent = (data.interviewHistory || []).length;
        
        const totalEndorsements = Object.values(data.endorsements || {}).reduce((s, v) => s + v, 0);
        document.getElementById('qs-endorsements').textContent = totalEndorsements;

        // We need connections count - approximate from answers
        document.getElementById('qs-connections').textContent = '—';

        // Fetch connections count
        try {
            const connRes = await fetch(`${API_URL}/users/connections`, { headers: getAuthHeaders() });
            const connData = await connRes.json();
            const accepted = connData.filter(c => c.status === 'accepted').length;
            document.getElementById('qs-connections').textContent = accepted;
        } catch(e) { /* ignore */ }

        // --- ATS Gauge ---
        document.getElementById('ats-number').textContent = data.atsScore || 0;
        document.getElementById('user-category').textContent = data.category || 'Not Set';
        document.getElementById('user-label').textContent = data.label || 'Complete questionnaire';
        drawAtsGauge(data.atsScore || 0);

        // --- Skill Radar Chart ---
        if (data.skillBreakdown) {
            const labels = Object.keys(data.skillBreakdown);
            const values = Object.values(data.skillBreakdown);
            
            new Chart(document.getElementById('skillRadarChart'), {
                type: 'radar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Your Skills',
                        data: values,
                        borderColor: '#f59e0b',
                        backgroundColor: 'rgba(245, 158, 11, 0.15)',
                        borderWidth: 2,
                        pointBackgroundColor: '#f59e0b',
                        pointBorderColor: '#fff',
                        pointRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    plugins: { legend: { display: false } },
                    scales: {
                        r: {
                            beginAtZero: true,
                            max: 100,
                            ticks: {
                                stepSize: 20,
                                color: '#a8a29e',
                                backdropColor: 'transparent',
                                font: { size: 10 }
                            },
                            grid: { color: 'rgba(255,255,255,0.08)' },
                            angleLines: { color: 'rgba(255,255,255,0.08)' },
                            pointLabels: {
                                color: '#fafaf9',
                                font: { size: 11, weight: '500' }
                            }
                        }
                    }
                }
            });
        }

        // --- Interview History Line Chart ---
        const history = data.interviewHistory || [];
        if (history.length > 0) {
            const chartLabels = history.map((h, i) => h.company + ' #' + (i + 1));
            const chartData = history.map(h => h.score);

            new Chart(document.getElementById('interviewLineChart'), {
                type: 'line',
                data: {
                    labels: chartLabels,
                    datasets: [{
                        label: 'Score',
                        data: chartData,
                        borderColor: '#f59e0b',
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#f59e0b',
                        pointBorderColor: '#fff',
                        pointRadius: 5,
                        pointHoverRadius: 7
                    }]
                },
                options: {
                    responsive: true,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 100,
                            ticks: { color: '#a8a29e', font: { size: 10 } },
                            grid: { color: 'rgba(255,255,255,0.05)' }
                        },
                        x: {
                            ticks: { color: '#a8a29e', font: { size: 10 }, maxRotation: 45 },
                            grid: { display: false }
                        }
                    }
                }
            });
        } else {
            document.getElementById('interviewLineChart').style.display = 'none';
            document.getElementById('noInterviewMsg').style.display = 'block';
        }

        // --- Suggestions ---
        const suggestionsBox = document.getElementById('suggestions-box');
        if (data.suggestions) {
            suggestionsBox.innerHTML = `
                <p style="margin-bottom: 0.5rem"><strong>Missing Skills:</strong> ${data.suggestions.missingSkills && data.suggestions.missingSkills.length ? data.suggestions.missingSkills.join(', ') : 'None detected'}</p>
                <p style="margin-bottom: 0.5rem"><strong>Formatting:</strong> <span style="color: var(--success)">${data.suggestions.formatting || 'N/A'}</span></p>
                <p><strong>Keywords to Add:</strong> ${data.suggestions.keywordsToAdd && data.suggestions.keywordsToAdd.length ? data.suggestions.keywordsToAdd.join(', ') : 'None detected'}</p>
            `;
        }

        // --- Companies ---
        const companiesBox = document.getElementById('companies-box');
        if (data.suggestedCompanies) {
            companiesBox.innerHTML = data.suggestedCompanies.map(company => `
                <div class="tag" style="padding: 0.5rem 1rem; font-size: 1rem; cursor: pointer; border: 1px solid var(--accent);">
                    ${company}
                </div>
            `).join('');
        }

        // --- Activity Feed ---
        loadActivityFeed();

        // --- Roadmap Rendering ---
        if (data.roadmap) {
            renderRoadmap(data.roadmap);
        }

    } catch (error) {
        console.error("Dashboard error:", error);
    }
});

// ATS Gauge Drawing (Custom Canvas)
function drawAtsGauge(score) {
    const canvas = document.getElementById('atsGauge');
    const ctx = canvas.getContext('2d');
    const size = 160;
    const center = size / 2;
    const radius = 65;
    const lineWidth = 12;

    ctx.clearRect(0, 0, size, size);

    // Background ring
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    // Score ring (animated)
    const endAngle = (score / 100) * Math.PI * 2 - Math.PI / 2;
    let currentAngle = -Math.PI / 2;
    const step = (endAngle - currentAngle) / 60;
    let frame = 0;

    function animate() {
        if (frame >= 60) return;
        frame++;
        currentAngle += step;

        ctx.clearRect(0, 0, size, size);
        // Background
        ctx.beginPath();
        ctx.arc(center, center, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = lineWidth;
        ctx.stroke();
        // Score
        ctx.beginPath();
        ctx.arc(center, center, radius, -Math.PI / 2, currentAngle);
        const gradient = ctx.createLinearGradient(0, 0, size, size);
        gradient.addColorStop(0, '#f59e0b');
        gradient.addColorStop(1, '#d97706');
        ctx.strokeStyle = gradient;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();

        requestAnimationFrame(animate);
    }
    animate();
}

// Activity Feed
async function loadActivityFeed() {
    try {
        const res = await fetch(`${API_URL}/users/activity`, { headers: getAuthHeaders() });
        const activities = await res.json();
        
        const feedEl = document.getElementById('activityFeed');
        
        if (!activities.length) {
            feedEl.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                    <i class="fas fa-bell-slash" style="font-size: 2rem; margin-bottom: 1rem; opacity: 0.3;"></i>
                    <p>No recent activity yet. Start connecting and practicing!</p>
                </div>
            `;
            return;
        }

        feedEl.innerHTML = activities.map(a => {
            const iconClass = a.type === 'interview' ? 'interview' : a.type === 'endorsement' ? 'endorsement' : 'connection';
            const icon = a.type === 'interview' ? 'fa-robot' : a.type === 'endorsement' ? 'fa-star' : 'fa-user-plus';
            const timeAgo = getTimeAgo(a.timestamp);

            return `
                <div class="activity-item">
                    <div class="activity-icon ${iconClass}"><i class="fas ${icon}"></i></div>
                    <div>
                        <div class="activity-text">${a.message}</div>
                        <div class="activity-time">${timeAgo}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch(e) {
        console.error("Activity feed error:", e);
    }
}

function getTimeAgo(timestamp) {
    if (!timestamp) return '';
    const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return Math.floor(seconds / 60) + 'm ago';
    if (seconds < 86400) return Math.floor(seconds / 3600) + 'h ago';
    return Math.floor(seconds / 86400) + 'd ago';
}

function renderRoadmap(roadmap) {
    const container = document.getElementById('roadmap-container');
    if (!container) return;
    container.innerHTML = '';

    let completedPoints = 0;
    let totalPoints = 0;

    roadmap.forEach(item => {
        totalPoints += item.points;
        if (item.completed) completedPoints += item.points;

        const itemDiv = document.createElement('div');
        itemDiv.style.cssText = `
            display: flex;
            align-items: center;
            gap: 1rem;
            padding: 0.8rem;
            background: rgba(255, 255, 255, 0.02);
            border: 1px solid var(--glass-border);
            border-radius: 12px;
            transition: all 0.3s;
        `;

        const checkIcon = item.completed ? 
            `<i class="fas fa-check-circle" style="color: var(--success); font-size: 1.2rem;"></i>` : 
            `<i class="far fa-circle" style="color: var(--text-secondary); font-size: 1.2rem; opacity: 0.5;"></i>`;

        itemDiv.innerHTML = `
            ${checkIcon}
            <div style="flex: 1;">
                <p style="font-size: 0.9rem; color: ${item.completed ? 'var(--text-secondary)' : 'var(--text-primary)'}; ${item.completed ? 'text-decoration: line-through; opacity: 0.6;' : ''}">${item.text}</p>
            </div>
            <span style="font-size: 0.75rem; font-weight: 700; color: var(--accent); opacity: 0.8;">+${item.points} XP</span>
        `;
        
        container.appendChild(itemDiv);
    });

    // Update Progress Bar
    const progressPercent = Math.round((completedPoints / totalPoints) * 100);
    const progressBar = document.getElementById('roadmap-progress-bar');
    const xpLabel = document.getElementById('roadmap-xp');
    
    if (progressBar) progressBar.style.width = `${progressPercent}%`;
    if (xpLabel) xpLabel.innerText = `${completedPoints} / ${totalPoints} XP`;
}
