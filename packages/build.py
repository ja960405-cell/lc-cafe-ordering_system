"""重新打包安裝檔：python3 packages/build.py，會產生 packages/lc-cafe-install.zip（sql.zip、web.zip、安裝說明.txt）"""
import io, subprocess, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'packages' / 'lc-cafe-install.zip'
tracked = subprocess.run(['git', '-C', str(ROOT), 'ls-files', '-z'], capture_output=True, check=True).stdout.decode().split('\0')


def pack(files):  # files = [(壓縮檔裡的名稱, 內容)]
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in files:
            z.writestr(name, data)
    return b.getvalue()


# 只放 Git 追蹤的檔案，自己的 config.local.php 不會被包進去
web = [f for f in tracked if f.startswith(('public/', 'src/')) or f in ('.htaccess', 'config.local.example.php')]
web = [f for f in web if not f.endswith('/README.md')]  # 資料夾說明只給 GitHub 看
assert web and 'config.local.php' not in web
sql = pack([(f, (ROOT / 'db' / f).read_bytes()) for f in ('01_schema.sql', '02_seed.sql')])
site = pack([('lc-cafe/' + f, (ROOT / f).read_bytes()) for f in web])
OUT.write_bytes(pack([('安裝說明.txt', (ROOT / 'packages' / '安裝說明.txt').read_bytes()), ('sql.zip', sql), ('web.zip', site)]))
print(OUT.name, f'{OUT.stat().st_size / 1e6:.1f} MB，網頁檔 {len(web)} 個')
