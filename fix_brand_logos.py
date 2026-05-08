import glob
import re
import os

html_files = glob.glob(r"d:/M.tech at RVCE/Notes/1st sem/DT_Lab/projectpilot/copy_dt_lab-main/frontend/src/app/components/**/*.html", recursive=True)
css_files = glob.glob(r"d:/M.tech at RVCE/Notes/1st sem/DT_Lab/projectpilot/copy_dt_lab-main/frontend/src/app/components/**/*.css", recursive=True)

# Update HTML instances of the mentor brand icon to the flask icon without the 'mentor' class
for file_path in html_files:
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Target various ways it might be written
    new_content = re.sub(r'<div class="brand-icon mentor">\s*<i class="fas fa-graduation-cap"></i>\s*</div>', r'<div class="brand-icon"><i class="fas fa-flask"></i></div>', content)
    new_content = re.sub(r'<div class="brand-icon mentor">\s*<i class="material-icons">school</i>\s*</div>', r'<div class="brand-icon"><i class="fas fa-flask"></i></div>', new_content)
    
    if new_content != content:
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated HTML: {file_path}")

# Update CSS instances of .brand-icon sizes/gradients in mentor specific files
for file_path in css_files:
    # only touch mentor files missing the updated brand-icon
    if 'mentor-' in file_path and 'dashboard' not in file_path:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()

        # Update width/height and linear gradient
        new_content = re.sub(r'\.brand-icon\s*{[^}]*}', r'.brand-icon {\n  width: 36px;\n  height: 36px;\n  border-radius: 10px;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: linear-gradient(135deg, #8b5cf6, #ec4899);\n  color: white;\n  font-size: 14px;\n}', content)
        
        # Also remove the global `* { font-family: ... }` issue if it exists
        new_content = re.sub(r'\*\s*\{\s*box-sizing:\s*border-box;\s*margin:\s*0;\s*padding:\s*0;\s*font-family:\s*"Inter",\s*"Segoe UI",\s*sans-serif;\s*\}', r'* {\n  box-sizing: border-box;\n  margin: 0;\n  padding: 0;\n}', new_content)

        # Make sure layout wrapper has the font
        if 'font-family: "Inter"' not in new_content and '.md-layout' in new_content:
            new_content = re.sub(r'\.md-layout\s*{([^}]*)}', r'.md-layout {\1\n  font-family: "Inter", "Segoe UI", sans-serif;\n}', new_content)

        if new_content != content:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(new_content)
            print(f"Updated CSS: {file_path}")
