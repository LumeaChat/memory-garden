"""Run from the development directory with the path to MiMi's ZIP."""
import json,sys,zipfile,collections,re,pathlib
root=pathlib.Path('catalogue')
s=pathlib.Path('index.html').read_text()
def embedded(n):
    return json.JSONDecoder().raw_decode(s.split('const '+n+'=')[1])[0]
def identity(p):
    return tuple(tuple(p[k]) for k in ('rows','colors','artworkRows','artworkColors'))
def validate(p):
    r,a=[[row.split(' ') for row in p[k]] for k in ('rows','artworkRows')]
    w,h=len(r[0]),len(r)
    if not (0<w<=128 and 0<h<=128 and len(a)==h and all(len(row)==w for row in r+a)):return 'dimensions'
    if not p['directional'] or not 1<=len(p['colors'])<=9 or len(p['names'])!=len(p['colors']) or not all(re.fullmatch('#[a-fA-F0-9]{6}',c) for c in p['colors']+p['artworkColors']):return 'palette'
    cells=set()
    counts=[0]*len(p['colors'])
    for y in range(h):
        for x in range(w):
            t,b=r[y][x],a[y][x]
            if t==b=='..':continue
            for token,palette in [(t,'colors'),(b,'artworkColors')]:
                if not re.fullmatch(r'[0-9]+[X/\\]',token) or int(token[:-1])>=len(p[palette]):return 'token/index'
            if len(t)!=2:return 'logical token'
            counts[int(t[0])]+=1
            cells.add((x,y))
    if counts!=p['ribbonCounts']:return 'counts'
    stack=[tuple(p['seed'])]
    if stack[0] not in cells:return 'seed'
    cells.remove(stack[0])
    for x,y in stack:
        for i in range(x-1,x+2):
            for j in range(y-1,y+2):
                if (i,j) in cells:cells.remove((i,j));stack.append((i,j))
    if cells:return f'{len(cells)} gems disconnected from seed'
with zipfile.ZipFile(sys.argv[1]) as z:
    files=sorted(n for n in z.namelist() if n.endswith('.json'))
    ps=[p for n in files for p in json.loads(z.read(n))['patterns']]
assert (len(files),len(ps))==(44,140)
old=embedded('openingPatterns')+[embedded('approvedSapphire')]+embedded('seaTurtlePatterns')
assert len(old)==15
assert collections.Counter(p['difficulty'] for p in ps)=={'Moderate':14,'Hard':82,'Super Hard':44}
assert sum(old[4]['ribbonCounts'])==3527
assert all(p in ps for p in embedded('daisyVariations'))
patterns={}
errors={}
seen=set()
for p in ps+old:
    key=re.sub('[^a-z0-9]+','-',p['name'].lower()).strip('-')
    assert key not in patterns and identity(p) not in seen,key
    seen.add(identity(p))
    patterns[key]=p
    reason=validate(p)
    if reason:errors[key]=reason
for name,value in [('patterns.js',patterns),('validation.json',errors)]:
    (root/name).write_text(('const sourcePatterns=' if name.endswith('.js') else '')+json.dumps(value,separators=(',',':'),ensure_ascii=False)+'\n')
print(len(patterns),errors)
