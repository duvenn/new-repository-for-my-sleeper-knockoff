# Builds the HardwoodVault card library from season-by-season NBA stats.
# usage: build-cards.py <stats folder> <player id csv> <app players json> <out.json>
# Stats: github.com/sumitrodatta/bball-reference-datasets. Photo numbers: github.com/djblechn-su/nba-player-team-ids and the app's players table.
import csv,collections,json,re,sys,unicodedata
D,IDS,DB,OUT=sys.argv[1:5];D=D.rstrip('/')+'/'
norm=lambda s:re.sub('[^a-z0-9]','',re.sub(r'\b(jr|sr|ii|iii|iv)\b\.?','',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()))
full=lambda s:re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower())
f=lambda v:float(v) if v not in('','NA',None) else None
rows=lambda n:csv.DictReader(open(D+n))
S=collections.defaultdict(list)
for r in rows('Player Per Game.csv'):
    if r['lg'] in('NBA','ABA'):S[(r['player_id'],int(r['season']))].append(r)
A={(r['player_id'],int(r['season']),r['team']):r for r in rows('Advanced.csv')}
star=collections.defaultdict(set)
for r in rows('All-Star Selections.csv'):star[r['player_id']].add(int(r['season']))
teams={}
for r in rows('End of Season Teams.csv'):
    if r['type'] in('All-NBA','All-ABA'):teams[(r['player_id'],int(r['season']))]=max(teams.get((r['player_id'],int(r['season'])),0),{'1st':3,'2nd':2,'3rd':1}.get(r['number_tm'],1))
deft={(r['player_id'],int(r['season'])) for r in rows('End of Season Teams.csv') if r['type']=='All-Defense'}
share=collections.defaultdict(dict);won=collections.defaultdict(set)
for r in rows('Player Award Shares.csv'):
    k=(r['player_id'],int(r['season']));a=r['award'].split()[-1];share[k][a]=max(share[k].get(a,0),f(r['share']) or 0)
    if r['winner'].upper()=='TRUE':won[k].add(a)
NOW=max(s for _,s in S)
nteams=collections.defaultdict(set);sea={}
for (p,s),l in S.items():
    for r in l:
        if not r['team'].endswith('TM'):nteams[(r['lg'],s)].add(r['team'])
    tot=next((r for r in l if r['team'].endswith('TM')),l[0]);real=[r for r in l if not r['team'].endswith('TM')] or l;main=max(real,key=lambda r:f(r['g']) or 0) if s!=NOW else real[-1]
    a=A.get((p,s,tot['team']),{});g=f(tot['g']) or 0;mp=f(tot['mp_per_game'])
    sea[(p,s)]=dict(p=p,s=s,lg=tot['lg'],name=tot['player'],team=main['team'],pos=next((v.split('-')[0] for v in (main['pos'],tot['pos']) if v and v!='NA'),''),age=f(tot['age']) or 26,g=g,mp=mp if mp is not None else 24,pts=f(tot['pts_per_game']) or 0,reb=f(tot['trb_per_game']) or 0,ast=f(tot['ast_per_game']) or 0,stl=f(tot['stl_per_game']),blk=f(tot['blk_per_game']),p3=f(tot['x3p_percent']),m3=f(tot['x3p_per_game']),per=f(a.get('per')),bpm=f(a.get('bpm')),vorp=f(a.get('vorp')),ws=f(a.get('ws')) or 0,ws48=f(a.get('ws_48')))
# How good was the season, next to everyone else that year?
by=collections.defaultdict(list)
for k,x in sea.items():by[(x['lg'],x['s'])].append(x)
def z(l,key,w=lambda x:1):
    v=[key(x) for x in l];m=sum(v)/len(v);sd=(sum((q-m)**2 for q in v)/len(v))**.5 or 1;return m,sd
for (lg,s),l in by.items():
    big=[x for x in l if x['g']*x['mp']>=(300 if s!=NOW else 60)] or l;games=max(x['g'] for x in l)
    load=lambda x:min(1,x['g']/(games*.62))**.5
    imp=(lambda x:(x['bpm'] if x['bpm'] is not None else -2)+2) if s>=1974 else (lambda x:((x['ws48'] or 0)*60))
    keys=[(.40,lambda x:max(-4,imp(x))*min(1,x['mp']/30)),(.34,lambda x:x['pts']),(.10,lambda x:x['ws']/max(1,x['g'])*82),(.09,lambda x:x['ast']+x['reb']*.55),(.07,lambda x:x['mp'])]
    zs=[(w,k,*z(big,k)) for w,k in keys]
    for x in l:
        k=(x['p'],s);x['raw']=sum(w*max(-2.5,min(4.6,(key(x)-m)/sd)) for w,key,m,sd in zs)*load(x)
        h=share.get(k,{});x['hon']=min(1.3,h.get('mvp',0)*1.1)+[0,.22,.36,.5][teams.get(k,0)]+(.3 if s in star[x['p']] else 0)+(.12 if k in deft else 0)+h.get('dpoy',0)*.35
        if lg=='ABA':x['raw']*=.84;x['hon']*=.6
        x['score']=x['raw']+x['hon']
# This season is only weeks old, so it leans on last season.
for (p,s),x in list(sea.items()):
    if s!=NOW:continue
    last=sea.get((p,s-1));w=x['g']/(x['g']+20);x['score']=w*x['raw']+(1-w)*(last['score'] if last else x['raw'])+(.75*w*last['hon'] if last else 0)+(.18 if x['pts']>=25 and x['raw']>1.6 else 0)
for (lg,s),l in by.items():
    n=len(nteams[(lg,s)]) or 30;l.sort(key=lambda x:-x['score'])
    for i,x in enumerate(l):x['rank']=(i+1)*(30/n)**.75
LADDER=[(1,97.5),(4,95.5),(8,94),(14,92),(24,90),(45,87),(80,84),(130,80),(200,76.5),(280,73),(360,70),(460,66),(700,62)]
def rung(rank):
    for (a,b),(c,d) in zip(LADDER,LADDER[1:]):
        if rank<=c:return b+(d-b)*(max(rank,a)-a)/(c-a)
    return 61
career=collections.defaultdict(list)
for x in sea.values():
    if x['g']>=(12 if x['s']!=NOW else 3) and x['mp']>=(7 if x['s']!=NOW else 6):career[x['p']].append(x)
proof={};great={}
for p,l in career.items():
    l.sort(key=lambda x:-x['score']);st=len(star[p]);an=sum((p,x['s']) in teams for x in l);mv=max([share.get((p,x['s']),{}).get('mvp',0) for x in l]+[0]);best=min(x['rank'] for x in l)
    young=any(x['s']>=NOW-1 and x['rank']<=20 for x in l)
    proof[p]=st>=3 or an>=1 or mv>=.02 or (st>=1 and best<=26) or young
    top=[x['score'] for x in l[:7]]+[0]*7;great[p]=l[0]['score']*.62+sum(top[:7])/7*.38+min(.5,.18*sum('mvp' in won.get((p,x['s']),()) for x in l))
order=sorted((p for p in career if proof[p]),key=lambda p:-great[p])
PEAK=[(24,99),(46,98),(74,97),(108,96),(150,95),(196,94),(246,93),(300,92),(360,91),(9999,90)]
peak={}
for i,p in enumerate(order):peak[p]=next(v for n,v in PEAK if i<n)
ACT={p for (p,s) in sea if s==NOW}
for p,l in career.items():
    # Someone still playing whose best season is the current one can't be past the ladder for it.
    top=peak.get(p) or min(89,round(rung(l[0]['rank'])))
    if p in ACT and p in peak:top=max(90,min(top,round(max(rung(l[0]['rank'])+1.5,90)) if l[0]['rank']>14 else top))
    for i,x in enumerate(l):
        o=top if not i else min(top-1,round(rung(x['rank'])+(.6 if x['hon']>.8 else 0)));
        if o>=90 and i and x['rank']>30:o=89
        if not proof[p] and o>76:o=round(76+(o-76)*.9)
        x['ovr']=max(60,min(99,o));x['prime']=i==0
        if i:x['ovr']=min(x['ovr'],l[0]['ovr']-1) # his best season is always strictly his best card

TIERS=[('BRONZE',0),('SILVER',70),('GOLD',75),('EMERALD',80),('SAPPHIRE',84),('RUBY',87),('AMETHYST',90),('DIAMOND',92),('GALAXY',95),('SUPERNOVA',98)]
tier=lambda o:[n for n,m in TIERS if o>=m][-1]
ids={r['BBRefID']:r for r in csv.DictReader(open(IDS,encoding='latin-1'))};esp={};cur={}
for name,e,team,pos,photo,ovr,num,prov in json.load(open(DB)):
    if e and photo:
        for k in(full(name),norm(name)):esp.setdefault(k,int(e))
    if e and photo and prov=='courtside':cur[norm(name)]=(team,num)
# Codes the app already uses for today's teams. Older teams keep their own.
CODE={'BRK':'BKN','PHO':'PHX','CHO':'CHA','NOH':'NOH','CHH':'CHH','WSB':'WSB'}
POS={'G':'SG','F':'SF','G-F':'SG','F-G':'SF','F-C':'PF','C-F':'C','':'SF'}
last={p:max(x['s'] for x in l) for p,l in career.items()};first={}
for (p,s) in sea:first[p]=min(first.get(p,9999),s)
players=[];cards=[];teamsx=[];ti={}
def photo(p):
    n=career[p][0]['name'];e=esp.get(full(n)) or esp.get(norm(n)) if p in ACT or last[p]>=2020 else None
    if e:return -e
    r=ids.get(p);v=r and r['NBAID'];return int(v) if v and v.isdigit() else 0
for p in sorted(career,key=lambda p:(-max(x['ovr'] for x in career[p]),p)):
    l=career[p];ph=photo(p);top=l[0]['ovr']
    # A card needs a face. Players from before 1996 are kept when they were real difference makers.
    if not ph or (last[p]<1996 and top<84):continue
    seasons=sorted(l,key=lambda x:x['s'])
    pi=len(players);players.append([l[0]['name'],ph])
    prev=None
    for x in seasons:
        k=(p,x['s']);aw=won.get(k,set())
        ty='MVP' if 'mvp' in aw else 'CURRENT' if x['s']==NOW else 'PRIME' if x['prime'] else 'ROOKIE' if x['s']==first[p] else 'DEFENSE' if 'dpoy' in aw else 'SIXTH' if 'smoy' in aw else 'ALLNBA' if teams.get(k) else 'ALLSTAR' if x['s'] in star[p] else 'LOCKDOWN' if k in deft else 'BREAKOUT' if prev and x['ovr']-prev['ovr']>=8 and x['ovr']>=80 else 'VETERAN' if x['age']>=35 else 'SEASON'
        if ty=='CURRENT' and x['prime'] and p in ACT:ty='CURRENT'
        prev=x;t=CODE.get(x['team'],x['team'])
        if t not in ti:ti[t]=len(teamsx);teamsx.append(t)
        d=lambda v,m=10:None if v is None else round(v*m)
        cards.append([pi,x['s'],ti[t],['PG','SG','SF','PF','C'].index(POS.get(x['pos'],x['pos'])),x['ovr'],ty,d(x['pts']),d(x['reb']),d(x['ast']),d(x['stl']),d(x['blk']),d(x['p3'],1000),d(x['m3']),int(x['prime'])])
c=collections.Counter(tier(x[4]) for x in cards);print('players',len(players),'cards',len(cards),dict(c));print(collections.Counter(x[5] for x in cards));print('active in',sum(1 for p in career if p in ACT and photo(p)),'of',len(ACT))
types=['MVP','CURRENT','PRIME','ROOKIE','DEFENSE','SIXTH','ALLNBA','ALLSTAR','LOCKDOWN','BREAKOUT','VETERAN','SEASON']
cols=list(zip(*cards));out={'now':NOW,'teams':teamsx,'types':types,'players':players,'p':[],'s':cols[1],'t':cols[2],'pos':''.join(map(str,cols[3])),'o':cols[4],'y':[types.index(v) for v in cols[5]],'st':[[v if v is not None else -1 for v in cols[i]] for i in range(6,13)],'pr':[i for i,v in enumerate(cols[13]) if v]}
n=collections.Counter(cols[0]);out['p']=[n[i] for i in range(len(players))]
json.dump(out,open(OUT,'w'),separators=(',',':'),ensure_ascii=False)
