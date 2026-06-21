# 🧠 Smart Task Manager — AntiGravity + Claude Code

> Built using a multi-agent workflow with AntiGravity and Claude Code.

## 📁 Project Structure

```
smart-task-manager/
├── index.html          # Main HTML structure (Frontend Agent)
├── style.css           # UI Styling with dark mode (Frontend Agent)
├── app.js              # Core task management logic (Backend Agent)
└── README.md           # Documentation (Planning Agent)
```

## ✨ Features

### Core
- ➕ Add Tasks
- ✅ Mark tasks as completed
- 🗑️ Delete tasks
- 📋 View pending & completed tasks separately
- 🔢 Display total task count

### Bonus
- 🔍 Task search/filter
- 🚦 Task priority (Low / Medium / High)
- 🌙 Dark mode toggle
- 📅 Due date selection

## 🤖 Multi-Agent Workflow

| Agent | Role | Responsibilities |
|-------|------|-----------------|
| Planning Agent | Architect | Requirements, folder structure, roadmap |
| Frontend Agent | UI Designer | HTML structure, CSS styling, responsive layout |
| Backend Agent | Logic Layer | Task CRUD, localStorage, state management |
| Integration Agent | QA | Connect all parts, testing, bug fixes |

## 🚀 How to Run

1. Open `index.html` in any modern browser
2. No build step required — pure HTML/CSS/JS!

## 🛠️ Technologies

- HTML5 (Semantic)
- Vanilla CSS (with CSS Variables for theming)
- Vanilla JavaScript (ES6+)
- LocalStorage API (persistence)
