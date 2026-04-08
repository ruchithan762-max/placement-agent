// Get user name from localStorage
const userName = localStorage.getItem('userName') || 'Guest';

// Track user visit
fetch('/api/user-visit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName })
});

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const tabName = tab.dataset.tab;
        
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
        
        tab.classList.add('active');
        document.getElementById(tabName).classList.add('active');
        
        if (tabName === 'dashboard') {
            loadDashboard();
        } else if (tabName === 'practice') {
            loadCategories();
        } else if (tabName === 'analytics') {
            loadDashboard();
        }
    });
});

// Load dashboard stats
async function loadDashboard() {
    try {
        const response = await fetch('http://localhost:3000/api/stats');
        const stats = await response.json();
        
        document.getElementById('totalQuestions').textContent = stats.totalQuestions;
        document.getElementById('attempted').textContent = stats.attempted;
        document.getElementById('accuracy').textContent = stats.accuracy + '%';
        document.getElementById('correct').textContent = stats.correct;
        
        const strongList = document.getElementById('strongAreas');
        strongList.innerHTML = stats.strongAreas.map(area => `<li>✅ ${area}</li>`).join('');
        
        const weakList = document.getElementById('weakAreas');
        weakList.innerHTML = stats.weakAreas.map(area => `<li>⚠️ ${area}</li>`).join('');
        
        // Update analytics progress bars
        updateAnalyticsProgress(stats);
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

function updateAnalyticsProgress(stats) {
    const categoryNames = {
        dsa: 0,
        systemDesign: 1,
        aptitude: 2,
        hr: 3
    };
    
    const progressBars = document.querySelectorAll('.progress-fill');
    const progressPercentages = document.querySelectorAll('.progress-item span:last-child');
    
    for (let category in stats.categoryProgress) {
        const progress = stats.categoryProgress[category];
        const index = categoryNames[category];
        
        if (progress.attempted > 0) {
            const percentage = Math.round((progress.correct / progress.attempted) * 100);
            if (progressBars[index]) {
                progressBars[index].style.width = percentage + '%';
            }
            if (progressPercentages[index]) {
                progressPercentages[index].textContent = percentage + '%';
            }
        } else {
            if (progressBars[index]) {
                progressBars[index].style.width = '0%';
            }
            if (progressPercentages[index]) {
                progressPercentages[index].textContent = '0%';
            }
        }
    }
}

// Load categories
async function loadCategories() {
    try {
        const response = await fetch('http://localhost:3000/api/categories');
        const categories = await response.json();
        
        const categoriesDiv = document.getElementById('categories');
        categoriesDiv.innerHTML = categories.map(cat => `
            <div class="category-card" onclick="selectCategory('${cat}')">
                <h3>${formatCategoryName(cat)}</h3>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

function formatCategoryName(cat) {
    const names = {
        'dsa': '💻 Data Structures & Algorithms',
        'aptitude': '🧮 Aptitude',
        'hr': '👔 HR Questions',
        'systemDesign': '🏗️ System Design'
    };
    return names[cat] || cat;
}

let currentQuestions = [];
let currentQuestionIndex = 0;
let currentCategory = '';

async function selectCategory(category) {
    currentCategory = category;
    try {
        const response = await fetch(`http://localhost:3000/api/questions/${category}`);
        currentQuestions = await response.json();
        currentQuestionIndex = 0;
        
        document.querySelector('.category-selector').style.display = 'none';
        document.getElementById('questionSection').style.display = 'block';
        
        loadQuestion();
    } catch (error) {
        console.error('Error loading questions:', error);
    }
}

function loadQuestion() {
    if (currentQuestionIndex >= currentQuestions.length) {
        alert('You have completed all questions in this category!');
        document.querySelector('.category-selector').style.display = 'block';
        document.getElementById('questionSection').style.display = 'none';
        return;
    }
    
    const question = currentQuestions[currentQuestionIndex];
    document.getElementById('questionText').textContent = question.question;
    
    const optionsDiv = document.getElementById('options');
    optionsDiv.innerHTML = question.options.map((option, index) => `
        <div class="option" data-index="${index}">${option}</div>
    `).join('');
    
    document.querySelectorAll('.option').forEach(opt => {
        opt.addEventListener('click', () => {
            document.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
        });
    });
    
    document.getElementById('feedback').classList.remove('show');
    document.getElementById('nextQuestion').style.display = 'none';
    document.getElementById('submitAnswer').style.display = 'block';
}

document.getElementById('submitAnswer').addEventListener('click', async () => {
    const selected = document.querySelector('.option.selected');
    if (!selected) {
        alert('Please select an answer');
        return;
    }
    
    const answerIndex = parseInt(selected.dataset.index);
    const question = currentQuestions[currentQuestionIndex];
    
    try {
        const response = await fetch('http://localhost:3000/api/submit-answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                questionId: question.id,
                answer: answerIndex,
                category: currentCategory,
                userName: userName
            })
        });
        
        const result = await response.json();
        
        const feedback = document.getElementById('feedback');
        feedback.classList.add('show');
        
        if (result.correct) {
            feedback.classList.remove('incorrect');
            feedback.classList.add('correct');
            feedback.innerHTML = `<strong>✅ Correct!</strong><br>${result.explanation}`;
            selected.classList.add('correct');
        } else {
            feedback.classList.remove('correct');
            feedback.classList.add('incorrect');
            feedback.innerHTML = `<strong>❌ Incorrect!</strong><br>${result.explanation}`;
            selected.classList.add('incorrect');
            document.querySelectorAll('.option')[result.correctAnswer].classList.add('correct');
        }
        
        document.getElementById('submitAnswer').style.display = 'none';
        document.getElementById('nextQuestion').style.display = 'block';
    } catch (error) {
        console.error('Error submitting answer:', error);
    }
});

document.getElementById('nextQuestion').addEventListener('click', () => {
    currentQuestionIndex++;
    loadQuestion();
});

// Mock Interview functionality
let mockInterval;

function startMockInterview(type) {
    // Track mock interview start
    fetch('/api/start-mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName, type })
    });

    document.querySelector('.mock-options').style.display = 'none';
    
    const timerDiv = document.getElementById('mockTimer');
    timerDiv.style.display = 'block';
    
    const mockContainer = document.querySelector('.mock-interview');
    
    let mockQuestionDiv = document.getElementById('mockQuestionContainer');
    if (!mockQuestionDiv) {
        mockQuestionDiv = document.createElement('div');
        mockQuestionDiv.id = 'mockQuestionContainer';
        mockQuestionDiv.style.marginTop = '30px';
        mockContainer.appendChild(mockQuestionDiv);
    }
    
    const mockQuestions = {
        technical: [
            "Explain the difference between var, let, and const in JavaScript.",
            "What is the time complexity of binary search?",
            "Explain what a closure is in JavaScript.",
            "What is the difference between SQL and NoSQL databases?",
            "Explain the concept of polymorphism in OOP."
        ],
        hr: [
            "Tell me about yourself.",
            "What are your greatest strengths and weaknesses?",
            "Why do you want to work for our company?",
            "Where do you see yourself in 5 years?",
            "Describe a challenging situation and how you handled it."
        ],
        aptitude: [
            "If 5 machines can produce 5 products in 5 minutes, how long will it take 100 machines to produce 100 products?",
            "A train 100m long takes 10 seconds to cross a pole. What is its speed?",
            "If A can complete a work in 10 days and B in 15 days, how long will they take together?",
            "Find the next number in the series: 2, 6, 12, 20, 30, ?",
            "If the price of an item increases by 20% and then decreases by 20%, what is the net change?"
        ]
    };
    
    const questions = mockQuestions[type];
    let currentQ = 0;
    let timeLeft = 1800;
    
    function showQuestion() {
        if (currentQ < questions.length) {
            mockQuestionDiv.innerHTML = `
                <div style="background: white; padding: 30px; border-radius: 15px; box-shadow: 0 5px 15px rgba(0,0,0,0.1);">
                    <h3 style="color: #667eea; margin-bottom: 20px;">Question ${currentQ + 1} of ${questions.length}</h3>
                    <p style="font-size: 1.2em; color: #333; margin-bottom: 30px;">${questions[currentQ]}</p>
                    <textarea id="mockAnswer" placeholder="Type your answer here..." style="width: 100%; min-height: 150px; padding: 15px; border: 2px solid #e9ecef; border-radius: 10px; font-size: 1em; font-family: inherit;"></textarea>
                    <div style="margin-top: 20px;">
                        <button onclick="nextMockQuestion()" class="btn-primary">Next Question</button>
                        <button onclick="endMockInterview()" class="btn-secondary">End Interview</button>
                    </div>
                </div>
            `;
        } else {
            endMockInterview();
        }
    }
    
    window.nextMockQuestion = function() {
        currentQ++;
        showQuestion();
    };
    
    window.endMockInterview = function() {
        clearInterval(mockInterval);
        mockQuestionDiv.innerHTML = `
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px; border-radius: 15px; color: white; text-align: center;">
                <h2>🎉 Mock Interview Completed!</h2>
                <p style="font-size: 1.2em; margin: 20px 0;">Great job! You answered ${currentQ} questions.</p>
                <p style="margin: 20px 0;">Time taken: ${Math.floor((1800 - timeLeft) / 60)} minutes ${(1800 - timeLeft) % 60} seconds</p>
                <button onclick="location.reload()" class="btn-primary" style="background: white; color: #667eea; margin-top: 20px;">Start New Interview</button>
            </div>
        `;
        timerDiv.style.display = 'none';
        document.querySelector('.mock-options').style.display = 'flex';
    };
    
    mockInterval = setInterval(() => {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        timerDiv.textContent = `⏱️ ${minutes}:${seconds.toString().padStart(2, '0')}`;
        timeLeft--;
        
        if (timeLeft < 0) {
            clearInterval(mockInterval);
            alert('Time is up!');
            endMockInterview();
        }
    }, 1000);
    
    showQuestion();
}

// Load dashboard on page load
loadDashboard();
