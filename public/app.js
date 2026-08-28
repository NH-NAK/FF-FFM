// Toast Notification Helper
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    if (isError) {
        toast.style.borderColor = 'rgba(255, 59, 48, 0.4)';
        toast.style.boxShadow = '0 10px 40px rgba(255, 59, 48, 0.2)';
    } else {
        toast.style.borderColor = 'rgba(0, 240, 255, 0.4)';
        toast.style.boxShadow = '0 10px 40px rgba(0, 240, 255, 0.2)';
    }
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}

// Convert bytes to human-readable size
function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Format date nicely
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('km-KH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// Load Server IP and Generate QR Code
async function loadServerInfo() {
    try {
        const response = await fetch('/api/ip');
        if (!response.ok) throw new Error("Failed to fetch server IP");
        const data = await response.json();
        
        const ip = data.ip;
        const port = data.port;
        
        document.getElementById('ipAddress').textContent = `${ip}:${port}`;
        
        // Determine host URL for the iOS device
        const localHostUrl = `http://${ip}:${port}`;
        
        // Generate QR Code pointing to local server URL
        const qrContainer = document.getElementById('qrcode');
        qrContainer.innerHTML = ''; // Clear loading text
        new QRCode(qrContainer, {
            text: localHostUrl,
            width: 180,
            height: 180,
            colorDark: '#080811',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });
        
        // Update Server Status Connection
        const serverStatus = document.getElementById('serverStatus');
        serverStatus.innerHTML = '<span class="status-dot"></span> Server: Active';
    } catch (err) {
        console.error(err);
        showToast("មិនអាចកំណត់ IP របស់ Server បានទេ", true);
        const serverStatus = document.getElementById('serverStatus');
        serverStatus.innerHTML = '<span class="status-dot error"></span> Server: Offline';
    }
}

// Fetch Patches List and Render Cards
async function loadPatches() {
    const grid = document.getElementById('patchesGrid');
    
    try {
        const response = await fetch('/api/patches');
        if (!response.ok) throw new Error("Failed to load patches");
        const data = await response.json();
        const patches = data.patches || [];
        
        if (patches.length === 0) {
            grid.innerHTML = '<div class="empty-state">មិនទាន់មានឯកសារ Patch ណាមួយឡើយ gng។</div>';
            return;
        }
        
        // Retrieve current page origin to build absolute URLs
        const serverURL = `${window.location.protocol}//${window.location.host}`;
        
        grid.innerHTML = '';
        patches.forEach(patch => {
            const card = document.createElement('div');
            card.className = 'patch-card';
            
            // Build the download link endpoint
            const downloadUrl = `${serverURL}/patches/${encodeURIComponent(patch.filename)}`;
            // Build the URL scheme to trigger 3105 import
            const installUrl = `threeoneosfive://import?url=${encodeURIComponent(downloadUrl)}`;
            
            const fileMeta = patch.metadata || {};
            const packageIdStr = fileMeta.packageID || 'N/A';
            const schemaVer = fileMeta.schemaVersion || '1';
            
            const securityStatus = fileMeta.securityStatus || 'Safe';
            const securityMessage = fileMeta.securityMessage || 'គោលដៅមានសុវត្ថិភាព';
            const badgeClass = securityStatus.toLowerCase();

            card.innerHTML = `
                <div class="patch-info">
                    <div class="patch-title">
                        ${patch.filename}
                        <span class="security-badge ${badgeClass}" title="${securityMessage}">${securityStatus}</span>
                    </div>
                    <div class="patch-details">
                        <div class="detail-item">ទំហំ: <strong>${formatBytes(patch.size)}</strong></div>
                        <div class="detail-item">កាលបរិច្ឆេទ: <strong>${formatDate(patch.createdAt)}</strong></div>
                        <div class="detail-item">Package ID: <span class="meta-id">${packageIdStr}</span></div>
                    </div>
                </div>
                <div class="patch-actions">
                    <button class="edit-btn" onclick="openEditModal('${patch.filename}', '${packageIdStr === 'N/A' ? '' : packageIdStr}')">✎</button>
                    <a class="install-btn" href="${installUrl}">ដំឡើង PATCH</a>
                </div>
            `;
            grid.appendChild(card);
        });
    } catch (err) {
        console.error(err);
        grid.innerHTML = '<div class="empty-state error">មានកំហុសក្នុងការទាញយកបញ្ជីឯកសារ។</div>';
    }
}

// Set Up File Upload Actions
function setupUpload() {
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const progressContainer = document.getElementById('progressContainer');
    const progressBar = document.getElementById('progressBar');

    // Trigger file selection on click
    dropZone.addEventListener('click', () => fileInput.click());

    // Highlight drop area on drag
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
        }, false);
    });

    // Handle dropped files
    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });

    // Handle selected files
    fileInput.addEventListener('change', (e) => {
        const files = e.target.files;
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });

    // Upload file function
    function handleFileUpload(file) {
        // Enforce extension validation
        if (!file.name.endsWith('.3105') && !file.name.startsWith('cache_res')) {
            showToast("សូមជ្រើសរើសឯកសារប្រភេទ .3105 ឬ cache_res!", true);
            return;
        }

        const formData = new FormData();
        formData.append('patch', file);

        progressContainer.style.display = 'block';
        progressBar.style.width = '0%';

        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/upload', true);

        // Update progress bar
        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percentComplete = (e.loaded / e.total) * 100;
                progressBar.style.width = percentComplete + '%';
            }
        });

        // Completed upload
        xhr.onload = function() {
            progressContainer.style.display = 'none';
            if (xhr.status === 200) {
                showToast("បង្ហោះឯកសារដោយជោគជ័យ gng!");
                loadPatches(); // Refresh patches list
            } else {
                showToast("ការបង្ហោះឯកសារបានបរាជ័យ", true);
            }
        };

        xhr.onerror = function() {
            progressContainer.style.display = 'none';
            showToast("មានបញ្ហាភ្ជាប់ទៅកាន់ Server", true);
        };

        xhr.send(formData);
    }
}

// Edit Modal Operations
function openEditModal(filename, currentPackageID) {
    document.getElementById('editFilename').value = filename;
    document.getElementById('editPackageID').value = currentPackageID;
    document.getElementById('editModal').style.display = 'flex';
}

function closeEditModal() {
    document.getElementById('editModal').style.display = 'none';
}

async function saveEdit() {
    const filename = document.getElementById('editFilename').value;
    const packageID = document.getElementById('editPackageID').value;
    
    if (!packageID.trim()) {
        showToast("សូមវាយបញ្ចូល Package ID!", true);
        return;
    }
    
    try {
        const response = await fetch('/api/patches/modify', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ filename, packageID })
        });
        
        const data = await response.json();
        if (response.ok && data.success) {
            showToast("កែប្រែគោលដៅដោយជោគជ័យ!");
            closeEditModal();
            loadPatches(); // Refresh patches list
        } else {
            showToast(data.error || "ការកែប្រែគោលដៅបានបរាជ័យ", true);
        }
    } catch (err) {
        console.error(err);
        showToast("មានបញ្ហាភ្ជាប់ទៅកាន់ Server", true);
    }
}

// Initialise Page Components
document.addEventListener('DOMContentLoaded', () => {
    loadServerInfo();
    loadPatches();
    setupUpload();
    
    // Bind modal actions
    document.getElementById('closeModal').addEventListener('click', closeEditModal);
    document.getElementById('cancelEdit').addEventListener('click', closeEditModal);
    document.getElementById('saveEdit').addEventListener('click', saveEdit);
    
    // Close modal on background click
    document.getElementById('editModal').addEventListener('click', (e) => {
        if (e.target.id === 'editModal') {
            closeEditModal();
        }
    });
});
