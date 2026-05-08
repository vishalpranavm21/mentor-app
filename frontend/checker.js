const fs = require('fs');
const html = fs.readFileSync('src/app/components/student-project-details/student-project-details.component.html', 'utf8');
const lines = html.split('\n');
const tags = [];
const regex = /<\/?([a-zA-Z0-9-]+)[^>]*>/g;
const trace = [];
for (let i = 0; i < lines.length; i++) {
    let match;
    while ((match = regex.exec(lines[i])) !== null) {
        let tag = match[1].toLowerCase();
        let full = match[0];
        if (tag === 'input' || tag === 'img' || tag === 'hr' || tag === 'br' || full.endsWith('/>')) continue;
        if (full.startsWith('</')) {
            let last = tags.pop();
            trace.push(`Line ${i + 1}: popped ${tag}, top was ${last ? last.tag : 'empty'}`);
            if (!last || last.tag !== tag) {
                fs.writeFileSync('checker_output.txt', trace.join('\n') + '\nMismatch at line ' + (i + 1));
                process.exit(1);
            }
        } else {
            tags.push({ tag, line: i + 1 });
            trace.push(`Line ${i + 1}: pushed ${tag}`);
        }
    }
}
