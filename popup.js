// Popup script for Universal Screenshot Extension

// Always show as ready since it works on all pages
const statusDiv = document.getElementById('status');
statusDiv.textContent = 'Ready to capture screenshots!';
statusDiv.className = 'status active';