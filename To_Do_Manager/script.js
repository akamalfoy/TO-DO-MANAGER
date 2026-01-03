// Task Management App
const STORAGE_KEY = 'todo-tasks';

// State
let tasks = [];
let currentFilter = 'all';
let selectedTaskId = null;
let draggedTaskId = null;
let draggedOverIndex = null;

// DOM Elements
const taskListContainer = document.getElementById('taskListContainer');
const emptyState = document.getElementById('emptyState');
const modalOverlay = document.getElementById('modalOverlay');
const addTaskForm = document.getElementById('addTaskForm');
const taskDetails = document.getElementById('taskDetails');
const taskDetailsContent = document.getElementById('taskDetailsContent');
const navItems = document.querySelectorAll('.nav-item');
const sectionTitle = document.getElementById('sectionTitle');
const sectionSubtitle = document.getElementById('sectionSubtitle');

// Initialize
function init() {
    loadTasks();
    setupEventListeners();
    render();
}

// Load tasks from localStorage
function loadTasks() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        try {
            tasks = JSON.parse(stored);
        } catch {
            tasks = [];
        }
    }
}

// Save tasks to localStorage
function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

// Generate unique ID
function generateId() {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// Date helpers
function isToday(dateString) {
    if (!dateString) return false;
    const date = new Date(dateString);
    const today = new Date();
    return date.toDateString() === today.toDateString();
}

function isFuture(dateString) {
    if (!dateString) return false;
    const date = new Date(dateString);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date > today;
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[date.getMonth()]} ${date.getDate()}`;
}

function formatFullDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

// Filter tasks
function getFilteredTasks() {
    switch (currentFilter) {
        case 'today':
            return tasks.filter(t => !t.completed && t.dueDate && isToday(t.dueDate));
        case 'upcoming':
            return tasks.filter(t => !t.completed && t.dueDate && isFuture(t.dueDate));
        case 'completed':
            return tasks.filter(t => t.completed);
        default:
            return tasks.filter(t => !t.completed);
    }
}

// Get counts
function getCount(filterType) {
    switch (filterType) {
        case 'all':
            return tasks.filter(t => !t.completed).length;
        case 'today':
            return tasks.filter(t => !t.completed && t.dueDate && isToday(t.dueDate)).length;
        case 'upcoming':
            return tasks.filter(t => !t.completed && t.dueDate && isFuture(t.dueDate)).length;
        case 'completed':
            return tasks.filter(t => t.completed).length;
        default:
            return 0;
    }
}

// Task operations
function addTask(title, description, priority, dueDate) {
    const newTask = {
        id: generateId(),
        title,
        description,
        completed: false,
        priority,
        dueDate: dueDate || null,
        createdAt: new Date().toISOString(),
        order: tasks.length,
    };
    tasks.push(newTask);
    saveTasks();
    render();
}

function updateTask(id, updates) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        Object.assign(task, updates);
        saveTasks();
        render();
        if (selectedTaskId === id) {
            renderTaskDetails(task);
        }
    }
}

function deleteTask(id) {
    tasks = tasks.filter(t => t.id !== id);
    if (selectedTaskId === id) {
        selectedTaskId = null;
        renderTaskDetails(null);
    }
    saveTasks();
    render();
}

function toggleComplete(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveTasks();
        render();
        if (selectedTaskId === id) {
            renderTaskDetails(task);
        }
    }
}

function reorderTasks(startIndex, endIndex) {
    const result = Array.from(tasks);
    const [removed] = result.splice(startIndex, 1);
    result.splice(endIndex, 0, removed);
    tasks = result.map((task, index) => ({ ...task, order: index }));
    saveTasks();
    render();
}

// Render functions
function render() {
    renderTaskList();
    renderSidebar();
    updateSectionHeader();
}

function renderTaskList() {
    const filteredTasks = getFilteredTasks();
    
    if (filteredTasks.length === 0) {
        emptyState.style.display = 'flex';
        taskListContainer.innerHTML = '';
        taskListContainer.appendChild(emptyState);
    } else {
        emptyState.style.display = 'none';
        taskListContainer.innerHTML = '';
        
        filteredTasks.forEach((task, index) => {
            const taskElement = createTaskElement(task, index);
            taskListContainer.appendChild(taskElement);
        });
    }
}

function createTaskElement(task, index) {
    const div = document.createElement('div');
    div.className = `task-item ${task.completed ? 'completed' : ''} ${selectedTaskId === task.id ? 'selected' : ''}`;
    div.draggable = true;
    div.dataset.taskId = task.id;
    
    const priorityClass = `priority-${task.priority}`;
    
    div.innerHTML = `
        <div class="task-item-content">
            <div class="drag-handle" draggable="false">⋮⋮</div>
            <button class="checkbox-custom ${task.completed ? 'checked' : ''}" data-action="toggle"></button>
            <div class="task-info">
                <h3 class="task-title">${escapeHtml(task.title)}</h3>
                ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ''}
                <div class="task-meta">
                    <span class="priority-dot ${priorityClass}"></span>
                    <span class="task-priority-text">${task.priority}</span>
                    ${task.dueDate ? `<span class="task-due-date">${formatDate(task.dueDate)}</span>` : ''}
                </div>
            </div>
        </div>
    `;
    
    // Event listeners
    div.addEventListener('click', (e) => {
        if (!e.target.closest('.checkbox-custom') && !e.target.closest('.drag-handle')) {
            selectTask(task.id);
        }
    });
    
    div.querySelector('.checkbox-custom').addEventListener('click', (e) => {
        e.stopPropagation();
        toggleComplete(task.id);
    });
    
    // Drag and drop
    div.addEventListener('dragstart', (e) => {
        draggedTaskId = task.id;
        div.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
    });
    
    div.addEventListener('dragend', () => {
        div.classList.remove('dragging');
        draggedTaskId = null;
        draggedOverIndex = null;
    });
    
    div.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        
        const filteredTasks = getFilteredTasks();
        const currentIndex = filteredTasks.findIndex(t => t.id === task.id);
        
        if (draggedOverIndex !== currentIndex) {
            div.classList.add('drag-over');
            draggedOverIndex = currentIndex;
        }
    });
    
    div.addEventListener('dragleave', () => {
        div.classList.remove('drag-over');
    });
    
    div.addEventListener('drop', (e) => {
        e.preventDefault();
        div.classList.remove('drag-over');
        
        if (draggedTaskId && draggedTaskId !== task.id) {
            const filteredTasks = getFilteredTasks();
            const sourceIndex = tasks.findIndex(t => t.id === draggedTaskId);
            const destIndex = tasks.findIndex(t => t.id === task.id);
            
            if (sourceIndex !== -1 && destIndex !== -1) {
                reorderTasks(sourceIndex, destIndex);
            }
        }
    });
    
    return div;
}

function renderSidebar() {
    // Update counts
    document.getElementById('count-all').textContent = getCount('all');
    document.getElementById('count-today').textContent = getCount('today');
    document.getElementById('count-upcoming').textContent = getCount('upcoming');
    document.getElementById('count-completed').textContent = getCount('completed');
    
    // Update total tasks
    document.getElementById('totalTasks').textContent = `${tasks.length} total tasks`;
    
    // Update active nav item
    navItems.forEach(item => {
        if (item.dataset.filter === currentFilter) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
}

function updateSectionHeader() {
    const filterTitles = {
        all: 'All Tasks',
        today: 'Today',
        upcoming: 'Upcoming',
        completed: 'Completed',
    };
    
    const filteredTasks = getFilteredTasks();
    sectionTitle.textContent = filterTitles[currentFilter];
    sectionSubtitle.textContent = `${filteredTasks.length} ${filteredTasks.length === 1 ? 'task' : 'tasks'}`;
}

function renderTaskDetails(task) {
    if (!task) {
        taskDetailsContent.innerHTML = '<p class="placeholder-text">Select a task to view details</p>';
        return;
    }
    
    const priorityOptions = [
        { value: 'low', label: 'Low', class: 'priority-low' },
        { value: 'medium', label: 'Medium', class: 'priority-medium' },
        { value: 'high', label: 'High', class: 'priority-high' },
    ];
    
    taskDetailsContent.innerHTML = `
        <form class="task-details-form" id="taskDetailsForm">
            <div class="details-form-group">
                <label class="details-label">Title</label>
                <input type="text" class="details-input" id="detailsTitle" value="${escapeHtml(task.title)}" placeholder="Task title">
            </div>
            <div class="details-form-group">
                <label class="details-label">Description</label>
                <textarea class="details-input details-textarea" id="detailsDescription" placeholder="Add a description...">${escapeHtml(task.description)}</textarea>
            </div>
            <div class="details-form-group">
                <label class="details-label">Priority</label>
                <div class="details-priority-buttons">
                    ${priorityOptions.map(opt => `
                        <button type="button" class="details-priority-btn ${task.priority === opt.value ? 'active' : ''}" data-priority="${opt.value}">
                            <span class="priority-dot ${opt.class}"></span>
                            <span>${opt.label}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
            <div class="details-form-group">
                <label class="details-label">Due Date</label>
                <div class="date-input-wrapper">
                    <span class="date-icon">📅</span>
                    <input type="date" class="details-input date-input" id="detailsDueDate" value="${task.dueDate || ''}">
                </div>
            </div>
            <div class="task-details-footer">
                <p class="created-date">Created ${formatFullDate(task.createdAt)}</p>
                <button type="button" class="delete-btn" id="deleteTaskBtn">
                    <span>🗑️</span>
                    <span>Delete task</span>
                </button>
            </div>
        </form>
    `;
    
    // Event listeners for details form
    const detailsForm = document.getElementById('taskDetailsForm');
    const detailsTitle = document.getElementById('detailsTitle');
    const detailsDescription = document.getElementById('detailsDescription');
    const detailsDueDate = document.getElementById('detailsDueDate');
    const priorityButtons = detailsForm.querySelectorAll('.details-priority-btn');
    const deleteBtn = document.getElementById('deleteTaskBtn');
    
    detailsTitle.addEventListener('blur', () => {
        updateTask(task.id, { title: detailsTitle.value });
    });
    
    detailsDescription.addEventListener('blur', () => {
        updateTask(task.id, { description: detailsDescription.value });
    });
    
    detailsDueDate.addEventListener('change', () => {
        updateTask(task.id, { dueDate: detailsDueDate.value || null });
    });
    
    priorityButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const priority = btn.dataset.priority;
            priorityButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            updateTask(task.id, { priority });
        });
    });
    
    deleteBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to delete this task?')) {
            deleteTask(task.id);
        }
    });
}

function selectTask(taskId) {
    selectedTaskId = selectedTaskId === taskId ? null : taskId;
    const task = tasks.find(t => t.id === selectedTaskId);
    renderTaskDetails(task);
    renderTaskList();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Event Listeners
function setupEventListeners() {
    // New task button
    document.getElementById('newTaskBtn').addEventListener('click', () => {
        modalOverlay.classList.add('active');
        document.getElementById('taskTitle').focus();
    });
    
    // Close modal buttons
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('cancelBtn').addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) {
            closeModal();
        }
    });
    
    // Add task form
    addTaskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('taskTitle').value.trim();
        const description = document.getElementById('taskDescription').value.trim();
        const priority = document.querySelector('.priority-btn.active').dataset.priority;
        const dueDate = document.getElementById('taskDueDate').value;
        
        if (title) {
            addTask(title, description, priority, dueDate);
            addTaskForm.reset();
            document.querySelector('.priority-btn[data-priority="medium"]').classList.add('active');
            document.querySelectorAll('.priority-btn').forEach(btn => {
                if (btn.dataset.priority !== 'medium') btn.classList.remove('active');
            });
            closeModal();
        }
    });
    
    // Priority buttons in modal
    document.querySelectorAll('.priority-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });
    
    // Filter navigation
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            currentFilter = item.dataset.filter;
            selectedTaskId = null;
            renderTaskDetails(null);
            render();
        });
    });
    
    // Close details button
    document.getElementById('closeDetailsBtn').addEventListener('click', () => {
        selectedTaskId = null;
        renderTaskDetails(null);
        renderTaskList();
    });
}

function closeModal() {
    modalOverlay.classList.remove('active');
    addTaskForm.reset();
    document.querySelector('.priority-btn[data-priority="medium"]').classList.add('active');
    document.querySelectorAll('.priority-btn').forEach(btn => {
        if (btn.dataset.priority !== 'medium') btn.classList.remove('active');
    });
}

// Initialize app
init();