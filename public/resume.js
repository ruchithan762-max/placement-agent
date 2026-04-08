// Get user name from localStorage
const userName = localStorage.getItem('userName') || 'Anonymous';

// Track user visit
fetch('/api/user-visit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName })
})
    .then(res => res.json())
    .then(data => {
        document.getElementById('userCount').textContent = data.totalUsers;
    });

// Update user count every 5 seconds
setInterval(() => {
    fetch('/api/user-count')
        .then(res => res.json())
        .then(data => {
            document.getElementById('userCount').textContent = data.totalUsers;
        });
}, 5000);

// Show selected file name
document.getElementById('resumeFile').addEventListener('change', (e) => {
    const fileName = e.target.files[0]?.name;
    if (fileName) {
        document.getElementById('fileName').textContent = `✓ Selected: ${fileName}`;
    }
});

// Upload and analyze resume
async function uploadResume() {
    const fileInput = document.getElementById('resumeFile');
    const file = fileInput.files[0];

    if (!file) {
        alert('⚠️ Please select a resume file first!');
        return;
    }

    // Show loading
    document.getElementById('loading').style.display = 'block';
    document.getElementById('suggestions').innerHTML = '';

    const formData = new FormData();
    formData.append('resume', file);
    formData.append('userName', userName);

    try {
        const response = await fetch('/api/upload-resume', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        // Hide loading
        document.getElementById('loading').style.display = 'none';

        if (data.success) {
            displaySuggestions(data.suggestions);
        } else {
            alert('❌ Error analyzing resume');
        }
    } catch (error) {
        document.getElementById('loading').style.display = 'none';
        alert('❌ Error uploading resume. Please try again.');
    }
}

function displaySuggestions(suggestions) {
    const container = document.getElementById('suggestions');

    if (suggestions.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; background: #fff3cd; border-radius: 10px;">
                <h3>😕 No matching job roles found</h3>
                <p>Try adding more technical skills to your resume!</p>
            </div>
        `;
        return;
    }

    let html = '<h2 style="text-align: center; color: #333; margin-bottom: 30px;">🎯 Recommended Job Roles for You</h2>';

    suggestions.forEach((suggestion, index) => {
        html += `
            <div class="job-card">
                <h3>${index + 1}. ${suggestion.role}</h3>
                <span class="match-badge">✓ ${suggestion.matchPercentage}% Match</span>
                
                <div style="margin: 15px 0;">
                    <strong style="color: #333;">Your Matching Skills:</strong><br>
                    ${suggestion.matchedSkills.map(skill => 
                        `<span class="skills-tag">${skill}</span>`
                    ).join('')}
                </div>
                
                <h4 style="color: #333; margin-top: 20px;">🏢 Companies Hiring (${suggestion.totalVacancies} Total Openings):</h4>
                <div class="company-list">
                    ${suggestion.companies.map(company => `
                        <div class="company-item">
                            <strong>${company.name}</strong><br>
                            <span class="vacancy-count">${company.vacancies}</span> openings
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}
