const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');

const app = express();
const PORT = process.env.PORT || 8000;

// Shadowrocket / Proxy subscription handler
app.get('/', (req, res, next) => {
    const ua = req.headers['user-agent'] || '';
    const isProxyApp = ua.includes('Shadowrocket') || 
                       ua.includes('Quantumult') || 
                       ua.includes('Loon') || 
                       ua.includes('Surge') || 
                       ua.includes('Potatso');
                       
    if (isProxyApp) {
        const host = req.headers.host || `${getLocalIP()}:${PORT}`;
        const proxyNode = `http://${host}#FF_Local_Proxy`;
        const base64Data = Buffer.from(proxyNode + '\n').toString('base64');
        res.setHeader('Content-Type', 'text/plain');
        return res.send(base64Data);
    }
    next();
});

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, __dirname);
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    }
});

const upload = multer({
    storage: storage,
    fileFilter: (req, file, cb) => {
        // Only accept .3105 files or files without extension that we force to .3105
        cb(null, true);
    }
});

// Helper function to get local IP address
function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            // Ignore loopback and non-IPv4 addresses
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

// Helper to parse plist metadata using parse_plist.py
function parsePatchMetadata(filePath) {
    return new Promise((resolve) => {
        execFile('python', [path.join(__dirname, 'parse_plist.py'), filePath], (error, stdout) => {
            if (error) {
                return resolve({ error: error.message });
            }
            try {
                const metadata = JSON.parse(stdout.trim());
                resolve(metadata);
            } catch (err) {
                resolve({ error: "Failed to parse Python script output: " + stdout });
            }
        });
    });
}

// Endpoint to list all patches and their metadata
app.get('/api/patches', async (req, res) => {
    try {
        const files = fs.readdirSync(__dirname);
        const patchFiles = files.filter(f => f.endsWith('.3105') || f.startsWith('cache_res'));
        
        const patches = [];
        for (const file of patchFiles) {
            const filePath = path.join(__dirname, file);
            const stats = fs.statSync(filePath);
            
            let metadata;
            if (file.startsWith('cache_res')) {
                metadata = {
                    schemaVersion: 1,
                    packageID: "Garena Free Fire Resource",
                    isPasswordProtected: false,
                    securityStatus: "Safe",
                    securityMessage: "ឯកសារធនធានហ្គេម (Game Cache Resource)"
                };
            } else {
                metadata = await parsePatchMetadata(filePath);
            }
            
            patches.push({
                filename: file,
                size: stats.size,
                createdAt: stats.birthtime,
                metadata: metadata
            });
        }
        res.json({ patches });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Endpoint to get server IP and port details
app.get('/api/ip', (req, res) => {
    res.json({
        ip: getLocalIP(),
        port: PORT
    });
});

// Endpoint to upload a new patch file
app.post('/api/upload', upload.single('patch'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
    }
    res.json({ success: true, filename: req.file.filename });
});

// Endpoint to modify packageID metadata in a patch file
app.post('/api/patches/modify', (req, res) => {
    const { filename, packageID } = req.body;
    if (!filename || !packageID) {
        return res.status(400).json({ error: "Missing filename or packageID parameters" });
    }
    
    const filePath = path.join(__dirname, filename);
    if (!fs.existsSync(filePath) || !filename.endsWith('.3105')) {
        return res.status(404).json({ error: "Patch file not found" });
    }

    execFile('python', [path.join(__dirname, 'modify_patch.py'), filePath, packageID], (error, stdout) => {
        if (error) {
            return res.status(500).json({ error: error.message });
        }
        try {
            const result = JSON.parse(stdout.trim());
            if (result.error) {
                return res.status(400).json({ error: result.error });
            }
            res.json({ success: true, packageID: result.packageID });
        } catch (err) {
            res.status(500).json({ error: "Failed to parse Python script output: " + stdout });
        }
    });
});

// Endpoint to serve the raw .3105 files with correct mime type
app.get('/patches/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, filename);
    
    if (!fs.existsSync(filePath) || (!filename.endsWith('.3105') && !filename.startsWith('cache_res'))) {
        return res.status(404).send('Patch file not found');
    }
    
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.sendFile(filePath);
});

// Start the server
app.listen(PORT, () => {
    const ip = getLocalIP();
    console.log(`\n==================================================`);
    console.log(`Server running at http://${ip}:${PORT}`);
    console.log(`Access locally at http://localhost:${PORT}`);
    console.log(`==================================================\n`);
});
