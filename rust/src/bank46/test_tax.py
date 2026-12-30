"""Run against the source DDL only. Never open a file database."""
import re
import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parent
db = sqlite3.connect(":memory:")
def source(path):
    return (root / path).read_text(encoding="utf-8")

for path, names in [("../db.rs", ["economy"]), ("../exchange.rs", ["btc_spot", "btc_position", "btc_log"]), ("../v46.rs", ["v46_ledger"])]:
    for name in names:
        db.execute(re.search("CREATE TABLE IF NOT EXISTS "+name+r"\s*\([^;]+;",source(path))[0])
db.executescript(source("schema.rs").split('execute_batch("',1)[1].split('")?',1)[0])
for _ in range(2):
    db.executescript(source("tax.sql"))

def post(user, prior, earned, amount, at=90000):
    db.execute("INSERT INTO economy(guild_id,user_id,name,balance) VALUES(1,?,'A',?)",(user,prior+amount))
    db.execute("INSERT INTO b46_receipts VALUES(NULL,1,?,3600,'history',?,?,0,0,0,1,?,0,0)",(user,earned,earned,earned))
    db.execute("INSERT INTO v46_ledger VALUES(NULL,1,?,'coins',?,'Подработка',?)",(user,amount,at))
    return db.execute("SELECT wealth,income,net,saved FROM b46_receipts ORDER BY id DESC LIMIT 1").fetchone()

db.execute("INSERT INTO b46_goals(g,u,name,target,pct) VALUES(1,2,'A',10000,25)")
assert post(2,32000000,600000,300000,89999)==(30000,24000,246000,10000)
assert post(3,32000000,480000,100000,89999)==(10000,7600,82400,0)
assert post(4,500000000,25000000,100000,89999)==(20000,25000,55000,0)
assert post(5,99999,25000000,50000)==(0,0,50000,0)
assert db.execute("SELECT sum(n) FROM b46_fees").fetchone()[0]==116600
assert db.execute("SELECT balance FROM economy WHERE user_id=2").fetchone()[0]==32236000
db.execute("INSERT INTO btc_log(g,u,kind,amount,fee,pnl,at) VALUES(1,2,'sell',200000,100,100000,90000)")
assert db.execute("SELECT base,commission,wealth,income FROM b46_receipts ORDER BY id DESC LIMIT 1").fetchone()==(1000,1,100,60)
print("OK: migration, progressive rates, 24h, treasury, savings, exchange")

import json
import subprocess
rates = db.execute("SELECT * FROM b46_rates ORDER BY threshold").fetchall()
subprocess.run(["node", "-e", """
require('./miniapp/bank-extra46.js');
const assert = require('node:assert/strict');
const rates = JSON.parse(process.argv[1]);
for (const [earned,n,net] of [[600000,300000,246000],[480000,100000,82400]])
  assert.equal(BankExtra46.calculate({rates,assets:32000000,earned},n).net,net);
""",json.dumps(rates)],cwd=root.parents[2],check=True)
print("OK: JS calculator matches SQLite")
