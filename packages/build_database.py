"""重新產生範例的「資料庫預覽」：python3 packages/build_database.py [mysql 的參數，例如 -uroot -p]
把 db/ 的兩個 SQL 匯入暫時的資料庫 lc_caffee_preview，讀出欄位、關聯和測試資料，寫進 demo/database-data.js，最後刪掉暫時的資料庫。
不會動到 lc_caffee。密碼雜湊只寫「已遮住」。"""
import json, re, subprocess, sys
from pathlib import Path

ROOT, DB, NOW = Path(__file__).resolve().parent.parent, 'lc_caffee_preview', '2001-01-01 00:00:00'
MYSQL = ['mysql', *sys.argv[1:], '--default-character-set=utf8mb4']


def run(sql):
    return subprocess.run([*MYSQL, '-N', '-r'], input=sql.encode(), capture_output=True, check=True).stdout.decode()


def rows(sql):  # sql 的每一列是一個 JSON_ARRAY(...)
    return [json.loads(x) for x in run(sql).splitlines()]


files = [re.sub(r'\blc_caffee\b', DB, (ROOT / 'db' / f).read_text('utf-8')) for f in ('01_schema.sql', '02_seed.sql')]
# 固定時間，才知道哪些欄位是匯入當下的時間
run(f"SET timestamp = UNIX_TIMESTAMP('{NOW}');\n" + '\n'.join(files))
try:
    info = f"FROM information_schema.%s WHERE table_schema = '{DB}'"
    cols = rows("SELECT JSON_ARRAY(table_name, column_name, column_type, is_nullable = 'YES', column_default, extra LIKE '%%auto_increment%%', column_comment) " + info % 'columns' + ' ORDER BY table_name, ordinal_position')
    keys = rows("SELECT JSON_ARRAY(table_name, index_name, non_unique, GROUP_CONCAT(column_name ORDER BY seq_in_index)) " + info % 'statistics' + ' GROUP BY table_name, index_name, non_unique')
    fks = rows("SELECT JSON_ARRAY(table_name, column_name, referenced_table_name, referenced_column_name) " + info % 'key_column_usage' + ' AND referenced_table_name IS NOT NULL ORDER BY table_name, constraint_name, ordinal_position')
    out = {}
    for t, note in rows('SELECT JSON_ARRAY(table_name, table_comment) ' + info % 'tables'):
        mine = [c for c in cols if c[0] == t]
        uniq = {k[3]: k[1] for k in keys if k[0] == t and not k[2]}
        pk = next(c for c, n in uniq.items() if n == 'PRIMARY').split(',')
        out[t] = {
            'note': note,
            'cols': [{'name': c[1], 'type': c[2], 'null': bool(c[3]), 'auto': bool(c[5]), 'def': c[4], 'note': c[6],
                      'pk': c[1] in pk, 'uq': c[1] in uniq and uniq[c[1]] != 'PRIMARY',
                      'fk': [[f[2], f[3]] for f in fks if f[0] == t and f[1] == c[1]]} for c in mine],
            'rows': rows(f"SELECT JSON_ARRAY({', '.join('CAST(`%s` AS CHAR)' % c[1] for c in mine)}) FROM {DB}.`{t}` ORDER BY {', '.join(pk)}"),
        }
        hide = {i for i, c in enumerate(mine) if c[1] == 'password_hash'}
        out[t]['rows'] = [['已遮住' if i in hide and v is not None else '匯入時間' if v == NOW else v for i, v in enumerate(r)] for r in out[t]['rows']]
finally:
    run(f'DROP DATABASE {DB}')

text = '// 由 packages/build_database.py 從 db/ 的 SQL 產生，不要直接修改\nconst TABLES = {\n' + ',\n'.join(f'{json.dumps(t)}: {json.dumps(v, ensure_ascii=False)}' for t, v in out.items()) + '\n};\n'
assert '$2y$' not in text
(ROOT / 'demo' / 'database-data.js').write_text(text, 'utf-8')
print(len(out), '張表，', sum(len(v['rows']) for v in out.values()), '筆測試資料')
