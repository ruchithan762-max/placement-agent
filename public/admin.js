// Load data on page load
loadAdminData();

// Refresh every 5 seconds
setInterval(loadAdminData, 5000);

async function loadAdminData() {
    try {
        // Get users
        const usersResponse = await fetch('/api/active-users');
        const usersData = await usersResponse.json();
        
        // Get activities
        const activitiesResponse = await fetch('/api/user-activities');
        const activitiesData = await activitiesResponse.json();
        
        // Update stats
        document.getElementById('totalUsers').textContent = usersData.users.length;
        document.getElementById('activeNow').textContent = usersData.users.length;
        document.getElementById('totalActivities').textContent = activitiesData.activities.length;
        
        // Display users
        displayUsers(usersData.users);
        
        // Display activities
        displayActivities(activitiesData.activities);
        
    } catch (error) {
        console.error('Error loading admin data:', error);
    }
}

function displayUsers(users) {
    const container = document.getElementById('userList');
    
    if (users.length === 0) {
        container.innerHTML = '<p>No users registered yet</p>';
        return;
    }
    
    let html = '';
    users.forEach(user => {
        const joinDate = new Date(user.joinedAt).toLocaleString();
        html += `
            <div class="user-card">
                <h4>👤 ${user.name}</h4>
                <p>📧 ${user.email}</p>
                <p>🕒 Joined: ${joinDate}</p>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function displayActivities(activities) {
    const container = document.getElementById('activityList');
    
    if (activities.length === 0) {
        container.innerHTML = '<p>No activities yet</p>';
        return;
    }
    
    let html = '';
    activities.forEach(activity => {
        const activityClass = activity.activityType.replace('-', ' ');
        const icon = getActivityIcon(activity.activityType);
        
        html += `
            <div class="activity-item ${activity.activityType}">
                <strong>${icon} ${activity.userName}</strong> 
                ${getActivityText(activity.activityType, activity.details)}
                <div class="time">${activity.time}</div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function getActivityIcon(type) {
    const icons = {
        'joined': '🎉',
        'visited': '👀',
        'practice': '📝',
        'mock-interview': '🎤',
        'resume-upload': '📄'
    };
    return icons[type] || '•';
}

function getActivityText(type, details) {
    const texts = {
        'joined': 'joined the platform',
        'visited': 'visited the dashboard',
        'practice': `practiced ${details}`,
        'mock-interview': `started ${details} mock interview`,
        'resume-upload': `uploaded resume: ${details}`
    };
    return texts[type] || details;
}
