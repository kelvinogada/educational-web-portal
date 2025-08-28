/**
 * Educational Web Portal Prototype
 * Backend: Node.js + Express
 * Storage: JSON file (data.json) for quick start
 * Auth: JWT (demo only)
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

require('dotenv').config();
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'changeme';

const DATA_PATH = path.join(__dirname, 'data.json');

function loadDB() {
  if (!fs.existsSync(DATA_PATH)) {
    const seed = {
      users: [
        // password: password123
        { id: uuidv4(), name: "Admin User", email: "admin@example.com", role: "admin", passwordHash: bcrypt.hashSync("password123", 8) },
        { id: uuidv4(), name: "Teacher One", email: "teacher@example.com", role: "teacher", passwordHash: bcrypt.hashSync("password123", 8) },
        { id: uuidv4(), name: "Student One", email: "student@example.com", role: "student", passwordHash: bcrypt.hashSync("password123", 8) }
      ],
      courses: [
        {
          id: "C001",
          title: "Intro to Computer Science",
          description: "Learn CS fundamentals: algorithms, data structures, and problem-solving.",
          instructorId: null,
          modules: [
            { id: "M001", title: "Algorithms 101", type: "article", content: "What is an algorithm? Steps, flowcharts, complexity basics."},
            { id: "M002", title: "Video: Big-O Basics", type: "video", url: "https://www.youtube.com/embed/__u_c4Z6z18" }
          ],
          quiz: {
            id: "Q001",
            questions: [
              { id: "Q1", type: "mcq", prompt: "What is Big-O notation used for?", options: ["Sorting arrays", "Measuring algorithm growth", "Counting bugs", "Naming variables"], answerIndex: 1 },
              { id: "Q2", type: "mcq", prompt: "Which data structure uses FIFO?", options: ["Stack", "Queue", "Tree", "Graph"], answerIndex: 1 }
            ]
          },
          discussions: [
            { id: uuidv4(), userName: "Student One", message: "Where can I find more practice problems?", createdAt: new Date().toISOString() }
          ]
        },
        {
          id: "C002",
          title: "Basic Mathematics",
          description: "Algebra, geometry, and trigonometry refresher for high school students.",
          instructorId: null,
          modules: [
            { id: "M101", title: "Linear Equations", type: "article", content: "Solving ax + b = c; slope-intercept form y = mx + b."},
            { id: "M102", title: "PDF: Triangle Identities", type: "pdf", url: "https://arxiv.org/pdf/2101.00027.pdf" }
          ],
          quiz: {
            id: "Q101",
            questions: [
              { id: "Q3", type: "mcq", prompt: "Slope of a horizontal line?", options: ["0", "1", "Undefined", "Infinity"], answerIndex: 0 }
            ]
          },
          discussions: []
        }
      ],
      enrollments: [
        // { userId, courseId }
      ],
      submissions: [
        // { id, userId, courseId, quizId, answers: [0,2,...], score, submittedAt }
      ]
    };
    fs.writeFileSync(DATA_PATH, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
}

function saveDB(db) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(db, null, 2));
}

// Auth helpers
function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
}
function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}

// Routes
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role } = req.body;
  const db = loadDB();
  if (db.users.find(u => u.email === email)) return res.status(400).json({ error: 'Email already exists' });
  const user = { id: uuidv4(), name, email, role: role || 'student', passwordHash: bcrypt.hashSync(password, 8) };
  db.users.push(user);
  saveDB(db);
  const token = signToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const db = loadDB();
  const user = db.users.find(u => u.email === email);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  if (!bcrypt.compareSync(password, user.passwordHash)) return res.status(401).json({ error: 'Invalid credentials' });
  const token = signToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

// Courses
app.get('/api/courses', authRequired, (req, res) => {
  const db = loadDB();
  const courses = db.courses.map(c => ({ id: c.id, title: c.title, description: c.description }));
  res.json(courses);
});

app.get('/api/courses/:id', authRequired, (req, res) => {
  const db = loadDB();
  const course = db.courses.find(c => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: 'Not found' });
  res.json(course);
});

// Quiz
app.get('/api/courses/:id/quiz', authRequired, (req, res) => {
  const db = loadDB();
  const course = db.courses.find(c => c.id === req.params.id);
  if (!course || !course.quiz) return res.status(404).json({ error: 'Not found' });
  // hide answers
  const quizSafe = { ...course.quiz, questions: course.quiz.questions.map(q => ({ id: q.id, type: q.type, prompt: q.prompt, options: q.options })) };
  res.json(quizSafe);
});

app.post('/api/courses/:id/quiz/submit', authRequired, (req, res) => {
  const { answers } = req.body; // array of selected indexes
  const db = loadDB();
  const course = db.courses.find(c => c.id === req.params.id);
  if (!course || !course.quiz) return res.status(404).json({ error: 'Not found' });
  let score = 0;
  course.quiz.questions.forEach((q, i) => {
    if (answers && answers[i] === q.answerIndex) score += 1;
  });
  const submission = {
    id: uuidv4(),
    userId: req.user.sub,
    courseId: course.id,
    quizId: course.quiz.id,
    answers: answers || [],
    score,
    submittedAt: new Date().toISOString()
  };
  db.submissions.push(submission);
  saveDB(db);
  res.json({ score, total: course.quiz.questions.length, submissionId: submission.id });
});

// Discussions
app.get('/api/courses/:id/discussions', authRequired, (req, res) => {
  const db = loadDB();
  const course = db.courses.find(c => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: 'Not found' });
  res.json(course.discussions || []);
});

app.post('/api/courses/:id/discussions', authRequired, (req, res) => {
  const { message } = req.body;
  const db = loadDB();
  const course = db.courses.find(c => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: 'Not found' });
  const post = { id: uuidv4(), userName: req.user.name, message, createdAt: new Date().toISOString() };
  course.discussions = course.discussions || [];
  course.discussions.push(post);
  saveDB(db);
  res.json(post);
});

// Serve frontend
app.use('/', express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});