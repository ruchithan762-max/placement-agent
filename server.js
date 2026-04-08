const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const mammoth = require('mammoth');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Create uploads folder if it doesn't exist
if (!fs.existsSync('./uploads')) {
    fs.mkdirSync('./uploads');
}

// Configure file upload
const storage = multer.diskStorage({
    destination: './uploads/',
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/pdf' || 
            file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF and DOCX files allowed'));
        }
    }
});

// Load questions data
const questionsData = JSON.parse(fs.readFileSync('./data/questions.json', 'utf8'));

// Load job data
const jobsData = JSON.parse(fs.readFileSync('./data/jobs.json', 'utf8'));

// Store user progress in memory (resets when server restarts)
let userProgress = {
    totalQuestions: 80,
    attempted: 0,
    correct: 0,
    accuracy: 0,
    weakAreas: [],
    strongAreas: [],
    categoryProgress: {
        dsa: { attempted: 0, correct: 0 },
        aptitude: { attempted: 0, correct: 0 },
        hr: { attempted: 0, correct: 0 },
        systemDesign: { attempted: 0, correct: 0 }
    }
};

// User tracking
let activeUsers = [];
let userActivities = [];

// API Routes
app.get('/api/questions/:category', (req, res) => {
    const category = req.params.category;
    const questions = questionsData[category] || [];
    res.json(questions);
});

app.get('/api/categories', (req, res) => {
    const categories = Object.keys(questionsData);
    res.json(categories);
});

app.post('/api/submit-answer', (req, res) => {
    const { questionId, answer, category, userName } = req.body;
    const questions = questionsData[category];
    const question = questions.find(q => q.id === questionId);
    
    if (question) {
        const isCorrect = question.correctAnswer === answer;
        
        // Update progress
        userProgress.attempted++;
        userProgress.categoryProgress[category].attempted++;
        
        if (isCorrect) {
            userProgress.correct++;
            userProgress.categoryProgress[category].correct++;
        }
        
        // Calculate accuracy
        userProgress.accuracy = Math.round((userProgress.correct / userProgress.attempted) * 100);
        
        // Update strong and weak areas
        updateAreasBasedOnProgress();

        // Track activity
        if (userName) {
            logActivity(userName, 'practice', category);
        }
        
        res.json({
            correct: isCorrect,
            explanation: question.explanation,
            correctAnswer: question.correctAnswer
        });
    } else {
        res.status(404).json({ error: 'Question not found' });
    }
});

app.get('/api/stats', (req, res) => {
    res.json(userProgress);
});

// User registration/login
app.post('/api/register-user', (req, res) => {
    const { name, email } = req.body;
    
    if (!name || !email) {
        return res.status(400).json({ error: 'Name and email required' });
    }

    const existingUser = activeUsers.find(u => u.email === email);
    
    if (!existingUser) {
        const newUser = {
            id: Date.now(),
            name: name,
            email: email,
            joinedAt: new Date().toISOString()
        };
        activeUsers.push(newUser);
        logActivity(name, 'joined', 'platform');
    }

    res.json({ success: true, name: name });
});

// Track user visit
app.post('/api/user-visit', (req, res) => {
    const { userName } = req.body;
    
    if (userName) {
        logActivity(userName, 'visited', 'dashboard');
    }
    
    res.json({ totalUsers: activeUsers.length });
});

app.get('/api/user-count', (req, res) => {
    res.json({ totalUsers: activeUsers.length });
});

// Get all active users
app.get('/api/active-users', (req, res) => {
    res.json({ users: activeUsers });
});

// Get user activities
app.get('/api/user-activities', (req, res) => {
    res.json({ activities: userActivities.slice(-50) }); // Last 50 activities
});

// Track mock interview
app.post('/api/start-mock-interview', (req, res) => {
    const { userName, type } = req.body;
    
    if (userName) {
        logActivity(userName, 'mock-interview', type);
    }
    
    res.json({ success: true });
});

// Resume upload and analysis
app.post('/api/upload-resume', upload.single('resume'), async (req, res) => {
    try {
        console.log('File upload started...');
        
        const userName = req.body.userName || 'Anonymous';
        
        if (!req.file) {
            console.log('No file uploaded');
            return res.status(400).json({ error: 'No file uploaded' });
        }

        console.log('File received:', req.file.originalname);
        console.log('File type:', req.file.mimetype);

        // Track activity
        logActivity(userName, 'resume-upload', req.file.originalname);

        let resumeText = '';

        // Extract text from PDF
        if (req.file.mimetype === 'application/pdf') {
            console.log('Processing PDF...');
            try {
                const pdfParse = require('pdf-parse');
                const dataBuffer = fs.readFileSync(req.file.path);
                const pdfData = await pdfParse(dataBuffer);
                resumeText = pdfData.text;
                console.log('PDF text extracted, length:', resumeText.length);
            } catch (pdfError) {
                console.error('PDF parsing error:', pdfError);
                return res.status(500).json({ error: 'Error reading PDF file. Please try a DOCX file instead.' });
            }
        }
        // Extract text from DOCX
        else if (req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            console.log('Processing DOCX...');
            try {
                const result = await mammoth.extractRawText({ path: req.file.path });
                resumeText = result.value;
                console.log('DOCX text extracted, length:', resumeText.length);
            } catch (docxError) {
                console.error('DOCX parsing error:', docxError);
                return res.status(500).json({ error: 'Error reading DOCX file' });
            }
        }

        if (!resumeText || resumeText.trim().length === 0) {
            console.log('No text extracted from file');
            return res.status(400).json({ error: 'Could not extract text from resume. Please make sure your resume contains readable text.' });
        }

        // Extract skills and suggest jobs
        console.log('Analyzing resume...');
        const suggestions = analyzeResumeAndSuggestJobs(resumeText);
        console.log('Analysis complete, suggestions:', suggestions.length);

        res.json({
            success: true,
            fileName: req.file.originalname,
            suggestions: suggestions
        });

    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'Error processing resume: ' + error.message });
    }
});

// Function to log activity
function logActivity(userName, activityType, details) {
    const activity = {
        id: Date.now(),
        userName: userName,
        activityType: activityType,
        details: details,
        timestamp: new Date().toISOString(),
        time: new Date().toLocaleTimeString()
    };
    
    userActivities.unshift(activity); // Add to beginning
    
    // Keep only last 100 activities
    if (userActivities.length > 100) {
        userActivities = userActivities.slice(0, 100);
    }
}

// Function to analyze resume and suggest jobs
function analyzeResumeAndSuggestJobs(resumeText) {
    const textLower = resumeText.toLowerCase();
    const suggestions = [];

    for (let role in jobsData.jobRoles) {
        const jobInfo = jobsData.jobRoles[role];
        let matchedSkills = [];

        // Check which skills match
        jobInfo.skills.forEach(skill => {
            if (textLower.includes(skill.toLowerCase())) {
                matchedSkills.push(skill);
            }
        });

        // If at least 2 skills match, suggest this role
        if (matchedSkills.length >= 2) {
            suggestions.push({
                role: role,
                matchedSkills: matchedSkills,
                matchPercentage: Math.round((matchedSkills.length / jobInfo.skills.length) * 100),
                companies: jobInfo.companies,
                totalVacancies: jobInfo.companies.reduce((sum, c) => sum + c.vacancies, 0)
            });
        }
    }

    // Sort by match percentage
    suggestions.sort((a, b) => b.matchPercentage - a.matchPercentage);

    return suggestions;
}

function updateAreasBasedOnProgress() {
    userProgress.strongAreas = [];
    userProgress.weakAreas = [];
    
    const categoryNames = {
        dsa: 'Data Structures & Algorithms',
        aptitude: 'Aptitude',
        hr: 'HR Questions',
        systemDesign: 'System Design'
    };
    
    for (let category in userProgress.categoryProgress) {
        const progress = userProgress.categoryProgress[category];
        if (progress.attempted > 0) {
            const accuracy = (progress.correct / progress.attempted) * 100;
            if (accuracy >= 70) {
                userProgress.strongAreas.push(categoryNames[category]);
            } else if (accuracy < 50) {
                userProgress.weakAreas.push(categoryNames[category]);
            }
        }
    }
    
    if (userProgress.strongAreas.length === 0) {
        userProgress.strongAreas = ['Start practicing to see your strengths!'];
    }
    
    if (userProgress.weakAreas.length === 0 && userProgress.attempted > 0) {
        userProgress.weakAreas = ['Keep up the good work!'];
    } else if (userProgress.weakAreas.length === 0) {
        userProgress.weakAreas = ['No weak areas yet'];
    }
}

app.listen(PORT, () => {
    console.log(`🚀 Smart Placement Prep Agent running on http://localhost:${PORT}`);
});
