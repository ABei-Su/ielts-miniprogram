"""Package an importable source archive without machine-local or build-only files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
target = root.parent / '雅思自习室小程序-可导入版.zip'
excluded = {'.git', 'node_modules', 'audio-source', 'tmp', '__pycache__'}
with ZipFile(target, 'w', ZIP_DEFLATED) as z:
    for p in sorted(root.rglob('*')):
        relative = p.relative_to(root)
        if p.is_file() and not any(part in excluded for part in relative.parts):
            if p.name.startswith('.env') or p.name == 'project.private.config.json':
                continue
            z.write(p, str(Path(root.name) / relative))
print(target)
