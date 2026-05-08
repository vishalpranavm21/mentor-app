import re

mapping = {
    'school': 'fas fa-graduation-cap',
    'dashboard': 'fas fa-chart-pie',
    'groups': 'fas fa-users',
    'inbox': 'fas fa-inbox',
    'forum': 'fas fa-comments',
    'chat_bubble': 'fas fa-comment-dots',
    'notifications': 'fas fa-bell',
    'logout': 'fas fa-sign-out-alt',
    'warning': 'fas fa-exclamation-triangle',
    'mark_email_unread': 'fas fa-envelope-open-text',
    'arrow_forward': 'fas fa-arrow-right',
    'emoji_events': 'fas fa-trophy',
    'check_circle': 'fas fa-check-circle',
    'check': 'fas fa-check',
    'close': 'fas fa-times',
    'info': 'fas fa-info-circle',
    'person_add': 'fas fa-user-plus',
    'science': 'fas fa-flask',
    'folder_open': 'fas fa-folder-open',
    'folder': 'fas fa-folder',
    'person_search': 'fas fa-search',
    'layers': 'fas fa-layer-group',
    'create_new_folder': 'fas fa-folder-plus',
    'add': 'fas fa-plus',
    'sports_score': 'fas fa-flag-checkered',
    'person': 'fas fa-user',
    'bolt': 'fas fa-bolt',
    'person_off': 'fas fa-user-slash',
}

import glob

files = glob.glob(r"d:/M.tech at RVCE/Notes/1st sem/DT_Lab/projectpilot/copy_dt_lab-main/frontend/src/app/components/**/*.html", recursive=True)

for file_path in files:
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    pattern = re.compile(r'<i\s+([^>]*)>([^<]*)</i>')
    
    def replacer(match):
        inner_text = match.group(2).strip()
        attrs = match.group(1)
        if 'material-icons' in attrs and inner_text in mapping:
            fa_class = mapping[inner_text]
            new_attrs = attrs.replace('material-icons', fa_class)
            return f"<i {new_attrs}></i>"
        elif 'material-icons' in attrs:
            # Fallback
            new_attrs = attrs.replace('material-icons', 'fas fa-circle')
            return f"<i {new_attrs}></i>"
        return match.group(0)

    new_content = pattern.sub(replacer, content)

    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(new_content)

print("Icons updated")
