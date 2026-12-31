"""SQLite smoke tests against extracted release statements. Never opens a file database."""
import re
import sqlite3
from pathlib import Path

src = Path(__file__).resolve().parents[2] / "rust" / "src"
def source(name):
    return (src / name).read_text(encoding="utf-8")

db = sqlite3.connect(":memory:")
def scalar(sql, params=()):
    return db.execute(sql, params).fetchone()[0]

def extract(name, table):
    match = re.search(r"CREATE TABLE IF NOT EXISTS " + table + r"\s*\([^;]+;", source(name))
    assert match, table
    return match.group()

for table in ("pet_album", "case_openings", "pets", "levels", "economy", "v46_players", "v46_bound"):
    db.execute(extract("db.rs", table))
for table in ("receipts44", "lots44","closet44"):
    db.execute(extract("studio.rs", table))
db.execute(extract("profile.rs", "game_journal"))
db.execute(extract("pet_trades.rs", "pet_trade_offers"))
db.execute("INSERT INTO pet_album VALUES(1,2,'lion')")
for table in ("btc_spot","btc_position","btc_log","btc_dust"):
    db.execute(extract("exchange.rs",table))
for _ in range(2):
    for file in ("v46.rs","v46/quests.rs","achievements/mod.rs", "bank46/schema.rs", "summon46/store.rs"):
        production = re.split(r"(?m)^#\[cfg\(test\)\]\s*\n\s*mod\s+\w+\s*\{", source(file), maxsplit=1)[0]
        for sql in re.findall(r'execute_batch\(\s*"([^"]+)"', production):
            if sql.lstrip().startswith("CREATE"):
                db.executescript(sql)
    db.executescript(source("bank46/tax.sql"))
    db.executescript(source("bank46/session.sql"))
assert scalar("SELECT COUNT(*) FROM v46_discovery") == 1
assert scalar("SELECT COUNT(*) FROM summon46_players") == 0
db.execute("INSERT INTO case_openings(guild_id,user_id,name,face,species) VALUES(1,2,'','','lion')")
assert scalar("SELECT COUNT(*) FROM v46_case_time") == 1
db.execute("INSERT INTO receipts44 VALUES(1,2,1,210,10,1234,0)")
db.execute("INSERT INTO receipts44 VALUES(1,2,50,49990,0,1234,9999999999999)")
db.execute("INSERT INTO lots44(g,seller,pet) VALUES(1,2,123)")
db.execute("UPDATE lots44 SET status='sold', fee=20")
db.execute("UPDATE lots44 SET status='sold', fee=20")
assert scalar("SELECT sum(n) FROM b46_fees WHERE g=1") == 30
assert scalar("SELECT count(*) FROM b46_fees WHERE g=2") == 0
db.execute("INSERT INTO v46_request VALUES(1,2,'identical','{}','{}',0)")
try:
    db.execute("INSERT INTO v46_request VALUES(1,2,'identical','{}','{}',0)")
    raise AssertionError("request should not be accepted twice")
except sqlite3.IntegrityError:
    pass
db.execute("INSERT INTO v46_request VALUES(2,2,'identical','{}','{}',0)")
db.execute("SAVEPOINT edition46")
db.execute("INSERT INTO v46_players(g,u,sparks) VALUES(1,2,100)")
db.execute("ROLLBACK TO edition46")
db.execute("RELEASE edition46")
assert scalar("SELECT COUNT(*) FROM v46_players") == 0
summary = re.search(r'prepare\("(WITH rounds AS [^"]+)"',source("recap46.rs"))[1]
for guild, user, time, kind in [(1,2,1767214799,0),(1,2,1767214800,0),(1,2,1798750799,0),
                               (1,2,1798750800,0),(2,2,1777214800,0),(1,3,1777214800,0),(1,2,1777214800,1)]:
    db.execute("INSERT INTO game_journal(guild,user,game,round_key,stake,paid,closed,kind) VALUES(?,?,'poker',?,10,30,?,?)",
               (guild,user,str(time),time,kind))
assert db.execute(summary, (1,2)).fetchall() == [('poker',2,2,40)]
assert scalar("PRAGMA integrity_check") == "ok"
print("OK: migrations x2, discoveries, case timestamps, fees, request scope, rollback, recap dates and isolation")

# Compile all static banking queries against the same schema the bot installs.
for f, table in [("rewards.rs", "coins40"),("rewards.rs","honors"),
                 ("studio.rs","weekly44"),("rewards.rs","roles44")]:
    db.execute(extract(f, table))

schema = source("bank46/schema.rs")
for sql in re.findall(r'format!\(\s*"([^"]+)"',schema):
    for op in ("INSERT", "UPDATE"):
        if "{table}" in sql:
            for table, guild, active, product in [
                ("lots44","NEW.g","NEW.status='open'","product='pet:'||NEW.pet"),
                ("pet_trade_offers","NEW.guild","NEW.status='pending'",
                 "product IN ('pet:'||NEW.offered,'pet:'||NEW.requested)")]:
                db.executescript(sql.format(**locals()))
        elif "b46_style_" in sql:
            db.executescript(sql.format(op=op))

queries=[]
for f in ("mod","credit","loan","products","policy"):
    for sql in re.findall(r'"((?:WITH |SELECT |INSERT |UPDATE |DELETE )[^"]*)"',source("bank46/"+f+".rs")):
        placeholders = re.findall(r"\?(\d*)", sql)
        n=max((int(p) for p in placeholders if p),default=len(placeholders))
        db.execute("EXPLAIN "+sql,[0]*n)
        queries.append(sql)
assert len(queries)>50
db.execute("INSERT INTO economy(guild_id,user_id,name,balance) VALUES(1,2,'A',450)")
for kind,amount,reason in [("coins",100,"Подработка"),("coins",350,"Доход питомцев"),
        ("sparks",500,"Подработка"),("coins",2300,"Подарок"),("coins",-12,"Подработка")]:
    db.execute("INSERT INTO v46_ledger(g,u,kind,delta,reason,at) VALUES (1,2,?,?,?,5000)",[kind,amount,reason])
assert scalar("SELECT sum(net) FROM b46_receipts WHERE regular=1")==450

def blocked(sql):
    try:
        db.execute(sql)
    except sqlite3.IntegrityError:
        return
    raise AssertionError(sql)

db.execute("UPDATE economy SET balance=300000 WHERE guild_id=1 AND user_id=2")
db.execute("INSERT INTO pets(id,guild_id,user_id,species) VALUES(5,1,2,'lion')")
contract="INSERT INTO b46_loans(g,u,product,title,n,rest,rate,base,start,last) VALUES(1,2,'pet:5','A',280000,280000,300,100,0,0)"
db.execute(contract)
blocked(contract)
blocked("UPDATE pets SET user_id=4 WHERE id=5")
blocked("DELETE FROM pets WHERE id=5")
blocked("INSERT INTO lots44(g,seller,pet,status) VALUES(1,2,5,'open')")
db.execute("INSERT INTO b46_fees(g,u,at,kind,n) VALUES (1,2,0,'shop',20000000)")
funds=next(sql for sql in queries if "sum(p.interest)" in sql)
assert db.execute(funds,[1]).fetchone()==(1000001,280000)
timer=next(sql for sql in queries if sql.startswith("SELECT DISTINCT l.g,l.u"))
debited=next(sql for sql in queries if sql.startswith("INSERT OR IGNORE INTO b46_debits"))
week=7*86400
db.execute("INSERT INTO b46_due(loan,due,principal,interest) VALUES(1,?,70000,1960)",[week])
assert not db.execute(timer,[week-86401]).fetchall()
assert db.execute(timer,[week-86400]).fetchall()==[(1,2,"A")]
db.execute("INSERT INTO b46_reminded VALUES(1,?,0)",[week])
assert not db.execute(timer,[week-86400]).fetchall()
assert db.execute(timer,[week]).fetchall()==[(1,2,"A")]
db.execute("UPDATE b46_loans SET auto=1")
db.execute("INSERT INTO b46_reminded VALUES(1,?,1)",[week])
assert db.execute(debited,[1,week,week]).rowcount==1
assert db.execute(debited,[1,week,week+1]).rowcount==0
assert not db.execute(timer,[week]).fetchall()
db.execute("UPDATE b46_loans SET closed=1,rest=0")
db.execute("UPDATE pets SET user_id=4 WHERE id=5")
assert db.execute(funds,[1]).fetchone()==(1000001,0)
assert scalar("PRAGMA integrity_check")=="ok"
print(f"OK: {len(queries)} bank queries, collateral, regular income filter, fund, reminders, one debit per due date")

# Examples from the release plan: true incremental tax across 500k, not a flat top rate.
for guild,prior,gross,net in [(20,600000,300000,246000),(21,480000,100000,82400)]:
    db.execute("INSERT INTO economy(guild_id,user_id,name,balance) VALUES(?,2,'Sample',?)",(guild,32000000+gross))
    db.execute("INSERT INTO b46_receipts(g,u,at,reason,gross,base,wealth,income,commission,regular,net,saved,bank) VALUES(?,2,99,'A',?,?,0,0,0,1,?,0,0)",(guild,prior,prior,prior))
    db.execute("INSERT INTO b46_post VALUES(?,2,100,'B',?,?,0,1,NULL)",(guild,gross,gross))
    assert scalar("SELECT net FROM b46_receipts WHERE g=? AND at=100",(guild,))==net
    assert scalar("SELECT balance FROM economy WHERE guild_id=?",(guild,))==32000000+net
    assert scalar("SELECT sum(n) FROM b46_fees WHERE g=?",(guild,))==gross-net
for ticket,game,stake,paid,kind in [(10,'mines',1000,24250,0),(11,'roulette',10000,0,0),(12,'poker',100,2000,0),(13,'rocket',500,500,1)]:
    db.execute("INSERT INTO game_journal(guild,user,game,round_key,ticket,stake) VALUES(20,2,?,?,?,?)",(game,str(ticket),ticket,stake))
    db.execute("UPDATE game_journal SET closed=200,paid=?,kind=? WHERE ticket=?",(paid,kind,ticket))
    db.execute("UPDATE game_journal SET closed=200 WHERE ticket=?",(ticket,))
assert scalar("SELECT net FROM b46_sessions WHERE g=20")==13250
for now in (1999,2000,2001):
    db.execute("DELETE FROM b46_sessions WHERE at<=?",(now-1800,))
    assert scalar("SELECT count(*) FROM b46_pending_session WHERE g=20")==int(now>=2000)
assert scalar("SELECT net FROM b46_pending_session WHERE g=20")==13250
print("OK: 246000 and 82400 net, 30 min casino session, refunds, retransmissions and online poker excluded")

# Run the real private-hand filters, including IDs beyond signed 64-bit range.
import json
for table in ("poker_private", "poker_review46"):
    db.execute(extract("profile.rs",table))
def statement(file,prefix):
    return re.search(re.escape(prefix)+r'[^"]+',source(file)).group()
active=statement("ai_sources.rs","SELECT EXISTS(SELECT 1 FROM poker_private")
recent=statement("ai_sources.rs","SELECT detail FROM poker_review46").replace("{count}","1")
prune=statement("poker_bots.rs","DELETE FROM poker_review46")
aggregate=statement("ai_sources.rs","SELECT max(closed),sum(stake)")
hand=2**64-2
db.execute("INSERT INTO poker_private(g,u,hand) VALUES(91,87,?)",(json.dumps({"id":hand,"deck":[51]}),))
assert scalar(active,(91,87))==1
db.execute("INSERT INTO poker_review46 VALUES(91,88,?,unixepoch(),'{}')",(str(hand),))
assert scalar(active,(91,87))==1
db.executemany("INSERT INTO poker_review46 VALUES(91,87,?,unixepoch(),'{}')",[(str(i),) for i in range(505)])
db.execute("INSERT INTO poker_review46 VALUES(91,87,?,unixepoch(),?)",(str(hand),'{"net":5}'))
db.execute(prune,(91,87))
assert scalar(active,(91,87))==0
assert scalar("SELECT COUNT(*) FROM poker_review46 WHERE g=91 AND u=87")==500
assert scalar(recent,(91,87,0))=='{"net":5}'
db.execute("INSERT INTO game_journal(guild,user,game,round_key,stake,paid,closed) VALUES(91,87,'poker_bots','bot-1',15,20,unixepoch())")
assert db.execute(aggregate,(91,87,"poker",0,20)).fetchone()[5]==15
assert not db.execute(aggregate,(91,87,"slots",0,20)).fetchall()
print("OK: private poker AI isolation, uint64 replay IDs, retention, regular bot history")

# Older trades must be searchable even after more than one page of recent entries.
all_rows,filtered=re.findall(r'SELECT at,kind,price,amount,fee,pnl,id FROM btc_log WHERE g=\?1[^"]+',source("exchange.rs"))
daily=statement("exchange.rs","SELECT coalesce(sum(pnl),0),count(*) FROM btc_log")
db.execute("INSERT INTO btc_log(g,u,kind,at,pnl) VALUES(91,87,'stop',unixepoch()-86401,-900)")
db.execute("INSERT INTO btc_log(g,u,kind,at,pnl) VALUES(91,88,'close',unixepoch(),1000)")
db.executemany("INSERT INTO btc_log(g,u,kind,at,pnl) VALUES(91,87,'buy',unixepoch(),0)",[()]*103)

maximum=2**63-1
first=db.execute(all_rows,(91,87,maximum,"")).fetchall()
assert len(first)==51
second=db.execute(all_rows,(91,87,first[49][6],"")).fetchall()
assert len(second)==51 and second[0]==first[50]
assert len(db.execute(all_rows,(91,87,second[49][6],"")).fetchall())==4
assert len(db.execute(filtered,(91,87,maximum,"stop")).fetchall())==1
assert db.execute(daily,(91,87)).fetchone()==(0,0)
db.execute("UPDATE btc_log SET at=unixepoch() WHERE g=91 AND u=87 AND kind='stop'")
assert db.execute(daily,(91,87)).fetchone()==(-900,1)
print("OK: 104 trades, stable history pagination, older filters, daily net and isolation")

# Recycle history must follow the same commit/rollback as its payment.
add_log=statement("pets46.rs","INSERT INTO recycle46_log")
read_log=statement("pets46.rs","SELECT at,title,level,gain,prior,paid FROM recycle46_log")
db.executemany(add_log,[(1,2,i,"pet",1,35,80,1) for i in range(102)])
db.executemany(add_log,[(1,3,111,"other",1,10,5,0),(2,2,112,"other",1,10,5,0)])
db.execute("SAVEPOINT failed_payment")
db.execute(add_log,(1,2,113,"failed",1,30,40,0))
db.execute("ROLLBACK TO failed_payment")
db.execute("RELEASE failed_payment")
history=db.execute(read_log,(1,2)).fetchall()
assert [r[0] for r in history]==list(range(101,1,-1))
assert history[0][1:]==("pet",1,35,80,1)
print("OK: workshop history, guild and user isolation, 100 most recent records and rollback")

db.execute(extract("studio.rs","weekly44"))
period=statement("bank46/report.rs","SELECT week,json_extract")
db.executemany("INSERT INTO weekly44 VALUES(?,?,?)",[(g,604800*i,'{"basket":500}') for i in range(60) for g in (11,12)])
assert db.execute(period,(11,55*604800)).fetchall()==[(604800*i,500) for i in range(55,2,-1)]
print("OK: 53 weekly snapshots, no future or cross-guild prices")
