const fs = require('fs');
const path = require('path');
const readline = require('readline');

const DB_FILE = path.join(__dirname, 'database.json');
const DOWNLOADS_DIR = '/storage/emulated/0/Download';
const PUBLIC_IMG_DIR = path.join(__dirname, 'public', 'images');

if (!fs.existsSync(PUBLIC_IMG_DIR)) {
    fs.mkdirSync(PUBLIC_IMG_DIR, { recursive: true });
}

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function readDB() {
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (e) {
        return { system_locked: false, views: 0, blogs: [] };
    }
}

function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function mainMenu() {
    console.log('\n=======================================');
    console.log('      EZRA DEVS BOT - TERMUX CLI       ');
    console.log('=======================================');
    console.log('1. Set/Change Profile Logo Picture');
    console.log('2. Inject Picture into a Specific Blog Line');
    console.log('3. Toggle Site Maintenance Lock');
    console.log('4. Exit');
    rl.question('\nChoose an option (1-4): ', (choice) => {
        if (choice === '1') setProfilePicture();
        else if (choice === '2') injectPictureToBlog();
        else if (choice === '3') toggleLock();
        else if (choice === '4') { rl.close(); process.exit(0); }
        else { console.log('❌ Invalid choice.'); mainMenu(); }
    });
}

function setProfilePicture() {
    rl.question('\nEnter the exact image file name in your Downloads folder (e.g., Ezra.png): ', (filename) => {
        const sourcePath = path.join(DOWNLOADS_DIR, filename.trim());
        const destPath = path.join(PUBLIC_IMG_DIR, 'logo.jpg');

        if (!fs.existsSync(sourcePath)) {
            console.log(`❌ Error: File not found at ${sourcePath}`);
            return mainMenu();
        }

        fs.copyFileSync(sourcePath, destPath);
        console.log('✅ Success! Your profile logo has been updated locally.');
        mainMenu();
    });
}

function injectPictureToBlog() {
    let db = readDB();
    if (!db.blogs || db.blogs.length === 0) {
        console.log('❌ No blogs found in the database. Add a blog via admin dashboard first.');
        return mainMenu();
    }

    console.log('\n--- Active Published Blogs ---');
    db.blogs.forEach((b) => console.log(`• Blog Number: ${b.id} -> Title: ${b.title}`));

    rl.question('\nEnter Blog Number (e.g., 1, B1, or b1): ', (userInput) => {
        let searchId = userInput.trim().toUpperCase();
        
        // Smart Conversion: If you type just "1", convert it automatically to "B1"
        if (!searchId.startsWith('B') && !isNaN(parseInt(searchId))) {
            searchId = 'B' + parseInt(searchId);
        }
        
        // Locate matching object by standardized ID name directly
        let blogIndex = db.blogs.findIndex(b => b.id.toUpperCase() === searchId);

        if (blogIndex === -1) {
            console.log(`❌ Invalid entry. Could not find a blog matching number: ${searchId}`);
            return mainMenu();
        }

        const selectedBlog = db.blogs[blogIndex];
        console.log(`\nSelected target: [${selectedBlog.id}] ${selectedBlog.title}`);

        rl.question('Enter image file name from Downloads folder (e.g., graphic.png): ', (filename) => {
            const sourcePath = path.join(DOWNLOADS_DIR, filename.trim());
            const savedFilename = `blog_${Date.now()}_${filename.trim()}`;
            const destPath = path.join(PUBLIC_IMG_DIR, savedFilename);

            if (!fs.existsSync(sourcePath)) {
                console.log(`❌ Error: Image not found at ${sourcePath}`);
                return mainMenu();
            }

            fs.copyFileSync(sourcePath, destPath);

            let contentLines = selectedBlog.content.split('\n');
            console.log('\n--- Current Blog Lines ---');
            contentLines.forEach((line, i) => console.log(`Line ${i + 1}: ${line}`));

            rl.question('\nAfter which line number do you want to inject the picture? (e.g., 3): ', (lineNum) => {
                let targetLine = parseInt(lineNum);
                if (isNaN(targetLine) || targetLine < 0 || targetLine > contentLines.length) {
                    console.log('❌ Invalid line number execution cancelled.');
                    return mainMenu();
                }

                const imgTag = `<img src="/images/${savedFilename}" class="blog-injected-img" alt="Blog Image" />`;
                contentLines.splice(targetLine, 0, imgTag);
                
                db.blogs[blogIndex].content = contentLines.join('\n');
                writeDB(db);

                console.log(`\n✅ Success! Picture safely injected right after line ${targetLine}.`);
                mainMenu();
            });
        });
    });
}

function toggleLock() {
    let db = readDB();
    db.system_locked = !db.system_locked;
    writeDB(db);
    console.log(`\n🔒 Site status updated! Maintenance Mode is now: ${db.system_locked ? 'ON (Locked)' : 'OFF (Live)'}`);
    mainMenu();
}

mainMenu();

