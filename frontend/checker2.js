const fs = require('fs');
const html = fs.readFileSync('src/app/components/student-project-details/student-project-details.component.html', 'utf8');
const tags = [];
const regex = /<\/?([a-zA-Z0-9-]+)(?:[^>]*?)>/g;
let match;
const trace = [];
while ((match = regex.exec(html)) !== null) {
    let tag = match[1].toLowerCase();
    let full = match[0];
    let line = html.substring(0, match.index).split('\n').length;

    // Ignore void elements
    if (tag === 'input' || tag === 'img' || tag === 'hr' || tag === 'br' || full.endsWith('/>')) continue;

    if (full.startsWith('</')) {
        let last = tags.pop();
        if (!last || last.tag !== tag) {
            fs.writeFileSync('checker_output2.txt', trace.slice(-20).join('\n') + '\nMismatch at line ' + line + ': found </' + tag + '>, but top was <' + (last ? last.tag : 'empty') + '> from line ' + (last ? last.line : 'none'));
            process.exit(1);
        }
        trace.push(`Line ${line}: popped ${tag}`);
    } else {
        tags.push({ tag, line });
        trace.push(`Line ${line}: pushed ${tag}`);
    }
}
fs.writeFileSync('checker_output2.txt', 'All good! Remaining stack: \n' + tags.map(t => t.tag + ' at ' + t.line).join('\n'));
