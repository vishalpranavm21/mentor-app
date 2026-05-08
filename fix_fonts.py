import glob
import re

html_files = glob.glob(r"d:/M.tech at RVCE/Notes/1st sem/DT_Lab/projectpilot/copy_dt_lab-main/frontend/src/app/components/**/*.html", recursive=True)
css_files = glob.glob(r"d:/M.tech at RVCE/Notes/1st sem/DT_Lab/projectpilot/copy_dt_lab-main/frontend/src/app/components/**/*.css", recursive=True)

# Update HTML instances of the brand icon.
for file_path in html_files:
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # We want to replace any <div class="brand-icon[*]"> ... </div> with the standard flask icon.
    new_content = re.sub(
        r'<div class="brand-icon[^"]*">\s*<i class="[^"]+"></i>\s*</div>',
        r'<div class="brand-icon"><i class="fas fa-flask"></i></div>',
        content
    )
    
    if new_content != content:
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated HTML: {file_path}")

# Remove font-family from global asterisk rules across all CSS
for file_path in css_files:
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    new_content = content
    # Look for * { ... font-family: ... } and remove font-family line.
    # It might be spread over lines.
    new_content = re.sub(
        r'(\*\s*\{[^\}]*)font-family:[^;]+;([^\}]*\})',
        r'\1\2',
        new_content
    )
    
    # Also standardize .brand-icon if it's there
    if '.brand-icon ' in new_content or '.brand-icon{' in new_content:
        # replace any specific .brand-icon.mentor or .brand-icon.student
        new_content = re.sub(r'\.brand-icon\.mentor\s*{[^}]+}', '', new_content)
        new_content = re.sub(r'\.brand-icon\.student\s*{[^}]+}', '', new_content)
        
        # update the main .brand-icon if we haven't already
        new_content = re.sub(
            r'\.brand-icon\s*{[^}]*}', 
            r'.brand-icon {\n  width: 36px;\n  height: 36px;\n  border-radius: 10px;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: linear-gradient(135deg, #8b5cf6, #ec4899);\n  color: white;\n  font-size: 14px;\n}', 
            new_content
        )

    if new_content != content:
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated CSS: {file_path}")
