const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const DB_FILE = path.join(__dirname, 'database.json');

function readDB() {
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (err) {
        return { system_locked: false, views: 0, admin_password: "Ezra254@2030", blogs: [] };
    }
}

function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

const server = http.createServer((req, res) => {
    let db = readDB();
    const { url, method } = req;

    if (url === '/' || url === '/index.html') {
        db.views += 1;
        writeDB(db);
    }

    if (db.system_locked && !url.startsWith('/admin') && !url.startsWith('/api/admin')) {
        res.writeHead(503, { 'Content-Type': 'text/html' });
        return res.end('<body style="background:#0B0F19;color:#E2E8F0;display:flex;justify-content:center;align-items:center;height:100vh;"><h1>🔧 Site Under Maintenance</h1></body>');
    }

    if (url === '/api/blogs' && method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(db.blogs));
    }

    // New API: Handle Likes Permanently
    if (url === '/api/blogs/like' && method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            const { blogId } = JSON.parse(body);
            const blog = db.blogs.find(b => b.id === blogId);
            if (blog) {
                blog.likes = (blog.likes || 0) + 1;
                writeDB(db);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify({ success: true, likes: blog.likes }));
            }
            res.writeHead(404); res.end();
        });
        return;
    }

    // New API: Handle Comments Permanently
    if (url === '/api/blogs/comment' && method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            const { blogId, text } = JSON.parse(body);
            const blog = db.blogs.find(b => b.id === blogId);
            if (blog && text) {
                if (!blog.comments) blog.comments = [];
                blog.comments.push(text);
                writeDB(db);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify({ success: true, comments: blog.comments }));
            }
            res.writeHead(404); res.end();
        });
        return;
    }

    if (url === '/api/admin/stats' && method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ views: db.views, system_locked: db.system_locked }));
    }

    if (url === '/api/admin/save' && method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            const { password, blogNumber, title, content } = JSON.parse(body);
            if (password !== db.admin_password) {
                res.writeHead(403, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify({ error: 'Unauthorized' }));
            }

            const bNum = blogNumber.trim().toUpperCase();
            const existingIndex = db.blogs.findIndex(b => b.id === bNum);

            if (existingIndex !== -1) {
                db.blogs[existingIndex].title = title;
                db.blogs[existingIndex].content = content;
                db.blogs[existingIndex].date = new Date().toLocaleDateString() + " (Edited)";
            } else {
                db.blogs.push({
                    id: bNum,
                    title: title,
                    content: content,
                    likes: 0,
                    comments: [],
                    date: new Date().toLocaleDateString()
                });
            }

            db.blogs.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' }));
            writeDB(db);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        });
        return;
    }

    if (url === '/api/admin/delete' && method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            const { password, blogNumber } = JSON.parse(body);
            if (password !== db.admin_password) {
                res.writeHead(403, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify({ error: 'Unauthorized' }));
            }

            const bNum = blogNumber.trim().toUpperCase();
            db.blogs = db.blogs.filter(b => b.id !== bNum);
            writeDB(db);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        });
        return;
    }

    let filePath = path.join(__dirname, 'public', url === '/' ? 'index.html' : url);
    let extname = path.extname(filePath);
    let contentType = 'text/html';
    if (extname === '.css') contentType = 'text/css';
    if (extname === '.js') contentType = 'text/javascript';
    if (extname === '.jpg' || extname === '.jpeg') contentType = 'image/jpeg';
    if (extname === '.png') contentType = 'image/png';

    fs.readFile(filePath, (err, data) => {
        if (err) { res.writeHead(404); res.end('404 File Not Found'); }
        else { res.writeHead(200, { 'Content-Type': contentType }); res.end(data); }
    });
});

server.listen(PORT, () => {
    console.log(`Server updating core running on port http://localhost:${PORT}/`);
});
