// Get the input box and task list
const inputBox = document.getElementById("input-box");
const listContainer = document.getElementById("list-container");

// Add a new task
function addTask() {
    // Check if input is empty
    if (inputBox.value === '') {
        alert('Please enter a task!');
        return;
    }
    
    // Create new task item
    let task = document.createElement('li');
    task.textContent = inputBox.value;
    
    // Create delete button
    let deleteBtn = document.createElement('span');
    deleteBtn.textContent = '×';
    
    // Add delete button to task
    task.appendChild(deleteBtn);
    
    // Add task to list
    listContainer.appendChild(task);
    
    // Clear input
    inputBox.value = '';
    
    // Save tasks
    saveTasks();
}

// Mark task as done or delete it
listContainer.onclick = function(e) {
    // If clicked on task text - mark as done
    if (e.target.tagName === 'LI') {
        e.target.classList.toggle('checked');
        saveTasks();
    }
    // If clicked on × button - delete task
    if (e.target.tagName === 'SPAN') {
        e.target.parentElement.remove();
        saveTasks();
    }
}

// Save tasks to browser
function saveTasks() {
    localStorage.setItem('tasks', listContainer.innerHTML);
}

// Load saved tasks
function loadTasks() {
    let savedTasks = localStorage.getItem('tasks');
    if (savedTasks) {
        listContainer.innerHTML = savedTasks;
    }
}

// Load tasks when page opens
loadTasks();
