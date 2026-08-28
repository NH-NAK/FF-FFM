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
        // If we are currently accessing via localtunnel HTTPS, use that host, otherwise use local IP
        const currentOrigin = `${window.location.protocol}//${window.location.host}`;
        
        // Update the copyable Rewrite rule dynamically with the current host origin URL
        const dynamicUrlSpan = document.getElementById('dynamicRewriteUrl');
        if (dynamicUrlSpan) {
            dynamicUrlSpan.textContent = currentOrigin;
        }
        
        // Generate QR Code pointing to local server URL
        const qrContainer = document.getElementById('qrcode');
        qrContainer.innerHTML = ''; // Clear loading text
        new QRCode(qrContainer, {
            text: currentOrigin,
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

// Set up MOD Installation Button Action (Direct download of cache_res)
function setupInstallButton() {
    const installBtn = document.getElementById('installModBtn');
    if (!installBtn) return;
    
    installBtn.addEventListener('click', () => {
        const serverURL = `${window.location.protocol}//${window.location.host}`;
        const downloadUrl = `${serverURL}/patches/cache_res.CfnFf59sr1SbsqQ6JqTKsEusjKs~3D`;
        
        showToast("កំពុងទាញយកឯកសារ MOD...");
        
        setTimeout(() => {
            window.location.href = downloadUrl;
        }, 1000);
    });
}

// Initialise Page Components
document.addEventListener('DOMContentLoaded', () => {
    loadServerInfo();
    setupInstallButton();
});
