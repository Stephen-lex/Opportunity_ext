// Universal Screenshot Tool - Content Script

(function() {
    'use strict';
    
    // Prevent multiple instances
    if (window.universalScreenshotLoaded) return;
    window.universalScreenshotLoaded = true;

    // Add CSS styles immediately
    const style = document.createElement('style');
    style.textContent = `
        #screenshot-btn {
            position: fixed !important;
            top: 20px !important;
            right: 20px !important;
            width: 60px !important;
            height: 60px !important;
            background: #4285f4 !important;
            color: white !important;
            border-radius: 50% !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            font-size: 24px !important;
            cursor: pointer !important;
            z-index: 999999 !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3) !important;
            border: none !important;
            font-family: Arial, sans-serif !important;
        }
        #screenshot-btn:hover {
            transform: scale(1.1) !important;
        }
        .selection-box {
            position: fixed !important;
            border: 3px solid #ff4444 !important;
            background: rgba(255, 68, 68, 0.2) !important;
            pointer-events: none !important;
            z-index: 999998 !important;
            box-shadow: 0 0 10px rgba(255, 68, 68, 0.5) !important;
        }
        .selection-box::after {
            content: attr(data-size) !important;
            position: absolute !important;
            top: -30px !important;
            left: 0 !important;
            background: #ff4444 !important;
            color: white !important;
            padding: 4px 8px !important;
            font-size: 12px !important;
            border-radius: 3px !important;
            font-weight: bold !important;
            font-family: Arial, sans-serif !important;
        }
    `;
    document.head.appendChild(style);

    let isActive = false;
    let isSelecting = false;
    let startX, startY;
    let selectionBox = null;
    let button = null;

    function createButton() {
        button = document.createElement('div');
        button.id = 'screenshot-btn';
        button.innerHTML = '📸';
        button.title = 'Click to start screenshot mode';
        document.body.appendChild(button);

        button.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleMode();
        });
    }

    function toggleMode() {
        isActive = !isActive;
        
        if (isActive) {
            button.style.background = '#ff4444';
            button.innerHTML = '🔴';
            button.title = 'Screenshot mode ON - drag to select area';
            document.body.style.cursor = 'crosshair';
        } else {
            button.style.background = '#4285f4';
            button.innerHTML = '📸';
            button.title = 'Click to start screenshot mode';
            document.body.style.cursor = '';
        }
    }

    function startSelection(e) {
        if (!isActive) return;
        
        e.preventDefault();
        e.stopPropagation();
        
        isSelecting = true;
        startX = e.clientX;
        startY = e.clientY;
        
        selectionBox = document.createElement('div');
        selectionBox.className = 'selection-box';
        document.body.appendChild(selectionBox);
    }

    function updateSelection(e) {
        if (!isSelecting || !selectionBox) return;
        
        e.preventDefault();
        
        let currentX = e.clientX;
        let currentY = e.clientY;
        
        let width = Math.abs(currentX - startX);
        let height = Math.abs(currentY - startY);
        
        // Calculate final dimensions (short side = 1024)
        let finalWidth, finalHeight;
        if (width > height) {
            finalHeight = 1024;
            finalWidth = Math.round((width / height) * 1024);
        } else {
            finalWidth = 1024;
            finalHeight = Math.round((height / width) * 1024);
        }
        
        let left = Math.min(startX, currentX);
        let top = Math.min(startY, currentY);
        
        selectionBox.style.left = left + 'px';
        selectionBox.style.top = top + 'px';
        selectionBox.style.width = width + 'px';
        selectionBox.style.height = height + 'px';
        selectionBox.setAttribute('data-size', finalWidth + 'x' + finalHeight);
    }

    function endSelection(e) {
        if (!isSelecting || !selectionBox) return;
        
        e.preventDefault();
        e.stopPropagation();
        
        const rect = selectionBox.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;
        
        if (width > 10 && height > 10) {
            captureArea(rect);
        }
        
        selectionBox.remove();
        selectionBox = null;
        isSelecting = false;
    }

    function captureArea(rect) {
        // Temporarily hide overlay
        if (selectionBox) selectionBox.style.display = 'none';
    
        // Wait for browser to repaint without overlay
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                chrome.runtime.sendMessage({ action: 'captureScreen' }, function(response) {
                    if (response.error) {
                        console.error('Screenshot failed:', response.error);
                        showError('Screenshot failed: ' + response.error);
                        return;
                    }
                    processScreenshot(response.dataUrl, rect);
                });
            });
        });
    }
    
    
    function endSelection(e) {
        if (!isSelecting || !selectionBox) return;
        
        e.preventDefault();
        e.stopPropagation();
        
        const rect = selectionBox.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;
        
        // Hide selection box immediately after selection
        selectionBox.style.display = 'none';
    
        if (width > 10 && height > 10) {
            captureArea(rect);
        }
    
        selectionBox.remove();
        selectionBox = null;
        isSelecting = false;
    }
    
    

    function processScreenshot(dataUrl, rect) {
        const img = new Image();
        img.onload = function() {
            // Calculate final dimensions
            let finalWidth, finalHeight;
            if (rect.width > rect.height) {
                finalHeight = 1024;
                finalWidth = Math.round((rect.width / rect.height) * 1024);
            } else {
                finalWidth = 1024;
                finalHeight = Math.round((rect.height / rect.width) * 1024);
            }
            
            // Create canvas for cropping
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = finalWidth;
            canvas.height = finalHeight;
            
            // Calculate device pixel ratio for accurate cropping
            const dpr = window.devicePixelRatio || 1;
            const sourceX = rect.left * dpr;
            const sourceY = rect.top * dpr;
            const sourceWidth = rect.width * dpr;
            const sourceHeight = rect.height * dpr;
            
            // Draw the cropped area from the full screenshot
            ctx.drawImage(img, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, finalWidth, finalHeight);
            
            // Download the result
            canvas.toBlob(function(blob) {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                const timestamp = new Date().toISOString().slice(0,19).replace(/[:.]/g, '-');
                const orientation = finalWidth > finalHeight ? 'landscape' : 'portrait';
                
                a.href = url;
                a.download = `screenshot-${orientation}-${finalWidth}x${finalHeight}-${timestamp}.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                showSuccess(rect.left + rect.width/2, rect.top + rect.height/2);
            });
        };
        img.src = dataUrl;
    }

    function showError(message) {
        const msg = document.createElement('div');
        msg.textContent = '❌ ' + message;
        msg.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            background: #dc3545;
            color: white;
            padding: 16px 24px;
            border-radius: 8px;
            font-size: 16px;
            z-index: 1000000;
            transform: translate(-50%, -50%);
            font-family: Arial, sans-serif;
            max-width: 300px;
            text-align: center;
        `;
        document.body.appendChild(msg);
        setTimeout(() => msg.remove(), 5000);
    }

    function showSuccess(x, y) {
        const msg = document.createElement('div');
        msg.textContent = '✅ Screenshot saved!';
        msg.style.cssText = `
            position: fixed;
            top: ${y - 30}px;
            left: ${x}px;
            background: #28a745;
            color: white;
            padding: 8px 16px;
            border-radius: 4px;
            font-size: 14px;
            z-index: 1000000;
            transform: translateX(-50%);
            font-family: Arial, sans-serif;
        `;
        document.body.appendChild(msg);
        setTimeout(() => msg.remove(), 3000);
    }

    // Event listeners
    document.addEventListener('mousedown', startSelection, true);
    document.addEventListener('mousemove', updateSelection, true);
    document.addEventListener('mouseup', endSelection, true);

    // Initialize
    function init() {
        if (document.body) {
            createButton();
        } else {
            setTimeout(init, 100);
        }
    }
    
    init();

})();