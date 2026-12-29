"""重新產生「資料庫預覽」：python3 packages/build_database.py [mysql 的參數，例如 -uroot -p]
把 db/ 的兩個 SQL 匯入暫時的資料庫 lc_caffee_preview，把 DESCRIBE 和 SELECT 的結果寫進 docs/資料庫預覽.md，最後刪掉暫時的資料庫。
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
    cols = rows("SELECT JSON_ARRAY(table_name, column_name) " + info % 'columns' + ' ORDER BY table_name, ordinal_position')
    keys = rows("SELECT JSON_ARRAY(table_name, column_name) " + info % 'statistics' + " AND index_name = 'PRIMARY' ORDER BY table_name, seq_in_index")
    fks = rows("SELECT JSON_ARRAY(table_name, column_name, referenced_table_name, referenced_column_name) " + info % 'key_column_usage' + ' AND referenced_table_name IS NOT NULL ORDER BY table_name, constraint_name, ordinal_position')
    out = {}
    for t, note in rows('SELECT JSON_ARRAY(table_name, table_comment) ' + info % 'tables'):
        mine = [c for c in cols if c[0] == t]
        pk = [k[1] for k in keys if k[0] == t]
        out[t] = {
            'note': note,
            'cols': [{'name': c[1], 'fk': [[f[2], f[3]] for f in fks if f[0] == t and f[1] == c[1]]} for c in mine],
            'rows': rows(f"SELECT JSON_ARRAY({', '.join('CAST(`%s` AS CHAR)' % c[1] for c in mine)}) FROM {DB}.`{t}` ORDER BY {', '.join(pk)}"),
        }
        hide = {i for i, c in enumerate(mine) if c[1] == 'password_hash'}
        desc = [x.split('\t') for x in run(f'DESCRIBE {DB}.`{t}`').splitlines()]
        out[t]['desc'] = desc
        out[t]['rows'] = [['已遮住' if i in hide and v is not None else '匯入時間' if v == NOW else v for i, v in enumerate(r)] for r in out[t]['rows']]
finally:
    run(f'DROP DATABASE {DB}')

def cell(v):
    return 'NULL' if v is None else str(v).replace('|', '\\|')


def grid(head, body):
    return '\n'.join('| ' + ' | '.join(r) + ' |' for r in [head, ['---'] * len(head), *[[cell(v) for v in r] for r in body]]) + '\n'


order = ['orders', 'order_items', 'menu_items', 'menu_categories', 'allergens', 'menu_item_allergens', 'payments', 'payment_methods', 'members', 'coupons', 'member_coupons', 'seats', 'employees']
assert sorted(order) == sorted(out)
md = f'''# 資料庫預覽

這是把 [`01_schema.sql`](../db/01_schema.sql) 和 [`02_seed.sql`](../db/02_seed.sql) 匯入 MySQL 8.0 後，直接查詢得到的結果。資料都是虛構的，密碼已遮住。

## SHOW TABLES

{grid(['Tables_in_lc_caffee', '說明', '欄位數', '資料筆數'], [[f'[`{t}`](#{t})', out[t]['note'], len(out[t]['cols']), len(out[t]['rows'])] for t in order])}
## 資料表的關聯

[![ER 圖](ER圖.png)](ER圖.png)

{grid(['資料表', '外鍵欄位', '參照'], [[f'[`{t}`](#{t})', f"`{c['name']}`", '、'.join(f'`{a}.{b}`' for a, b in c['fk'])] for t in order for c in out[t]['cols'] if c['fk']])}'''
for t in order:
    v = out[t]
    md += f'''
## {t}

{v['note']}　[回到最上面](#資料庫預覽)

```sql
DESCRIBE {t};
```

{grid(['Field', 'Type', 'Null', 'Key', 'Default', 'Extra'], [[f'**{d[0]}**', *d[1:]] for d in v['desc']])}
```sql
SELECT * FROM {t};
```

{grid([c['name'] for c in v['cols']], v['rows'])}'''
assert '$2y$' not in md
(ROOT / 'docs' / '資料庫預覽.md').write_text(md, 'utf-8')
print(len(out), '張表，', sum(len(v['rows']) for v in out.values()), '筆測試資料')
