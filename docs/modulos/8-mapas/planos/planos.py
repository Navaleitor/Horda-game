import json,collections
LOW,HI,SOL='low','hi','sol'
class M:
    def __init__(s,id,name,hx,hz,sub,f1,f2):
        s.id,s.name,s.hx,s.hz,s.sub,s.t1,s.t2=id,name,hx,hz,sub,f1,f2
        s.f={1:[],2:[]};s.slab=[];s.hole=[];s.st=[];s.sp=[];s.sn=[];s.lab=[];s.zone=[];s.base=None;s.fab=None;s.over=[];s.rock=[]
    def b(s,f,k,cx,cz,w,d): s.f[f].append((k,cx-w/2,cz-d/2,cx+w/2,cz+d/2))
    def r(s,f,k,x0,z0,x1,z1): s.f[f].append((k,x0,z0,x1,z1))
    # muro recto con huecos (centro, ancho)
    def w(s,f,x0,z0,x1,z1,g=()):
        v=x0==x1;a,b=(z0,z1) if v else (x0,x1)
        a,b=min(a,b),max(a,b);cur=a
        for c,n in sorted(g)+[(b+.5,1)]:
            e=c-n/2
            if e>cur: s.r(f,SOL,*((x0-.5,cur,x0+.5,e) if v else (cur,z0-.5,e,z0+.5)))
            cur=c+n/2
    def lab4(s,f,x,z,t): s.lab.append((f,x,z,t))
def mir(m,f,k,x,z,w,d):
    for sx in(1,-1):
        for sz in(1,-1): m.b(f,k,sx*x,sz*z,w,d)
maps=[]
# ── 1 PLAZA ──
m=M('1-plaza-sitiada','Plaza Sitiada',65,65,'Ciudad en ruinas · 130 × 130 m · 4 entradas','PISO 1 · Calle y plantas bajas','PISO 2 · Viviendas y puentes (a 5 m)');maps.append(m)
m.base=(-12,-10,12,10);m.fab=(0,3)
for sx in(1,-1):
  for sz in(1,-1):
    X=lambda v:sx*v
    Z=lambda v:sz*v
    for f in(1,2):
        m.w(f,X(14),Z(64),X(14),Z(40),[(Z(50),6)])
        m.w(f,X(40),Z(14),X(64),Z(14),[(X(50),6)])
    m.w(1,X(14),Z(40),X(40),Z(40),[(X(27),6)])
    m.w(1,X(40),Z(40),X(40),Z(14),[(Z(27),6)])
    for c,l in((17.5,5),(26,6),(35,6)):
        m.b(2,LOW,X(c),Z(40.4),l,.8);m.b(2,LOW,X(40.4),Z(c),.8,l)
    m.slab+= [(min(X(14),X(64)),min(Z(40),Z(64)),max(X(14),X(64)),max(Z(40),Z(64))),(min(X(40),X(64)),min(Z(14),Z(40)),max(X(40),X(64)),max(Z(14),Z(40)))]
    x0,x1=sorted((X(34),X(44)));z0,z1=sorted((Z(58),Z(63)))
    m.st.append((x0,z0,x1,z1,'E' if sx>0 else 'W'))
    for f in(1,2):
        m.b(f,HI,X(24),Z(50),1.2,4);m.b(f,HI,X(50),Z(33),4,1.2);m.b(f,LOW,X(52),Z(50),4,1)
    m.b(1,HI,X(22),Z(22),1.2,4);m.b(1,LOW,X(31),Z(31),4,1);m.b(1,LOW,X(8),Z(30),4,1);m.b(1,LOW,X(30),Z(8),1,4)
    m.b(1,LOW,X(7),Z(17),4,1);m.b(1,LOW,X(20),Z(8),1,4);m.b(1,HI,X(7),Z(42),4,1.2);m.b(1,HI,X(42),Z(6),1.2,4)
    m.b(1,LOW,X(12-3),Z(9.6),6,.8);m.b(1,LOW,X(11.6),Z(7),.8,5)
for s in(1,-1):
    m.slab.append((-14,min(s*47,s*53),14,max(s*47,s*53)));m.slab.append((min(s*47,s*53),-14,max(s*47,s*53),14))
    m.b(2,LOW,0,s*50,1,3);m.b(2,LOW,s*50,0,3,1)
m.sp=[(1,0,-61,'N'),(1,61,0,'E'),(1,-61,0,'O'),(1,0,61,'4')]
m.sn=[(2,44,-44),(2,-44,44)]
m.zone=[(1,-6,-27,6,-19),(1,-6,19,6,27),(1,-27,-5,-22,5),(1,22,-5,27,5)]
for t,x,z in(('Hotel',-39,-54),('Banco',45,-54),('Mercado',-39,55),('Teatro',45,55)):
    m.lab4(1,x if x>0 else -26,-45 if z<0 else 45,t);m.lab4(2,-26 if x<0 else 26,-45 if z<0 else 45,t)
m.lab4(2,0,-56,'puente');m.lab4(2,0,57,'puente');m.lab4(2,0,0,'(abierto: se ve la plaza)')
# ── 2 ESTACION ──
m=M('2-estacion-terminal','Estación Terminal',85,45,'Estación de tren abandonada · 170 × 90 m · 4 entradas','PISO 1 · Vías, vestíbulo y oficinas','PISO 2 · Galería, pasarela y oficinas altas (a 5 m)');maps.append(m)
m.base=(-12,19,12,33);m.fab=(0,28)
for f in(1,2):
    for s in(1,-1):
        m.w(f,s*30,12,s*30,44,[(s*0+38,6)]+([(17,5)] if f==1 else []))
        m.w(f,s*64,22,s*64,44,[(31,6)] if f==1 else [])
        m.w(f,s*47,22,s*47,44,[(28,6)])
        m.w(f,s*30,22,s*64,22,[(s*38,6),(s*56,6)] if f==1 else [])
        m.b(f,LOW,s*38,31,4,1);m.b(f,LOW,s*55,37,4,1);m.b(f,HI,s*21,38,1.2,4)
m.w(1,-30,12,30,12,[(-18,8),(0,10),(18,8)]);m.w(2,-30,12,30,12,[(0,7)])
m.slab=[(-30,12,30,44),(-64,22,-30,44),(30,22,64,44),(-4,-34,4,12),(-42,-44,42,-34)]
m.hole=[(-14,17,14,35)]
for s in(1,-1):
    m.st.append((min(s*23,s*28),20,max(s*23,s*28),30,'S'))
    m.st.append((min(s*42,s*52),-42,max(s*42,s*52),-37,'W' if s>0 else 'E'))
    m.b(2,LOW,s*7,35.6,8,.8);m.b(2,LOW,s*14.6,26,.8,8);m.b(2,LOW,s*7,16.4,8,.8)
    m.b(2,LOW,s*14,-34.5,8,.8);m.b(2,LOW,s*30,-34.5,8,.8);m.b(2,HI,s*22,-40,1.2,4)
    m.b(1,HI,s*15,-39,1.2,1.2);m.b(1,HI,s*30,-39,1.2,1.2);m.b(1,LOW,s*8,-34,4,1)
    m.b(1,LOW,s*8,19.4,7,.8);m.b(1,LOW,s*11.6,26,.8,7)
    for z in(-28,-16,-4): m.b(1,LOW,s*74,z+5,1,4)
    for x,z in((10,6),(24,6),(38,6),(52,6),(66,8),(66,-34)): m.b(1,LOW,s*x,z+1,4,1)
    m.b(1,HI,s*46,12,4,1.2);m.b(1,HI,s*72,20,1.2,4);m.b(1,LOW,s*73,33,4,1)
    m.b(1,HI,s*9,-10,1.2,4);m.b(1,LOW,s*9,-22,1,4)
for x,z in((-54,-28),(-24,-28),(28,-28),(58,-28),(-42,-16),(38,-16),(-60,-4),(-26,-4),(22,-4),(52,-4)): m.b(1,'train',x,z,20,3.6)
m.b(2,LOW,-2.5,-14,3,1);m.b(2,LOW,2.5,-3,3,1)
m.sp=[(1,0,-41,'N'),(1,81,-10,'E'),(1,-81,-10,'O'),(1,80,38,'4')]
m.sn=[(2,-36,-39),(2,36,-39)]
m.zone=[(1,-6,13.5,6,17.5),(1,-29,13.5,-20,19),(1,20,13.5,29,19)]
m.lab=[(1,-55,27,'Oficinas'),(1,55,27,'Taller'),(1,0,40,'Vestíbulo'),(1,44,-22,'vías'),(1,-44,-22,'vías'),(2,0,26,'hueco: se ve la base'),(2,11,-20,'pasarela'),(2,-55,27,'Oficinas altas'),(2,55,27,'Almacén'),(2,0,-40,'Galería norte'),(2,0,41,'Galería')]
# ── 3 CANTERA ──
m=M('3-la-cantera','La Cantera',75,75,'Mina a cielo abierto · 150 × 150 m · 4 entradas','PISO 1 · Foso y túneles de la mina','PISO 2 · Terraza exterior y pasarela (a 5 m)');maps.append(m)
m.base=(-13,-6,13,12);m.fab=(0,6)
# roca = todo lo que no es foso ni túnel
m.rock=[(-75,-75,75,75)]
m.open=[(-42,-38,42,38),(-60,-20,-42,-12),(-60,-20,-52,56),(-60,48,60,56),(52,-20,60,56),(42,-20,60,-12),(-5,38,5,48),(-10,56,10,72)]
m.slab=[(-75,-75,75,-38),(-75,38,75,75),(-75,-38,-42,38),(42,-38,75,38),(-42,-26,42,-20)]
m.st=[(-34,-37.5,-22,-29.5,'W'),(22,-37.5,34,-29.5,'E'),(-41.5,14,-33.5,26,'S'),(33.5,14,41.5,26,'S')]
m.slab+=[(-42,-38,-34,-29.5),(34,-38,42,-29.5),(-42,26,-33.5,38),(33.5,26,42,38)]
# macizo bajo los rellanos de rampa
m.solidUnder=[(-42,-38,-34,-29.5),(34,-38,42,-29.5),(-42,26,-33.5,38),(33.5,26,42,38)]
for s in(1,-1):
    m.b(1,LOW,s*8,-5.6,8,.8);m.b(1,LOW,s*12.6,3,.8,8);m.b(1,LOW,s*8,11.6,8,.8)
    for x,z,k in((8,-14,LOW),(22,-8,LOW),(20,8,HI),(9,22,LOW),(22,24,HI),(28,0,LOW),(15,31,LOW),(9,-31,HI)): m.b(1,k,s*x,z,4,1 if k==LOW else 1.2)
    m.b(1,LOW,s*57,10,4,1);m.b(1,LOW,s*54.5,34,4,1);m.b(1,LOW,s*30,50,1,3.5)
    m.b(2,LOW,s*20,-20.5,8,.8);m.b(2,LOW,s*6,-25.5,8,.8)
    for x,z,k in((14,-44,LOW),(30,-46,HI),(10,-56,HI),(26,-60,LOW),(48,-50,LOW),(62,-38,HI),(50,-8,LOW),(62,-12,HI),(64,14,LOW),(48,8,HI),(52,30,LOW),(62,46,HI),(38,44,LOW),(20,44,HI),(8,50,LOW),(26,60,LOW)): m.b(2,k,s*x,z,4,1 if k==LOW else 1.2)
    m.b(2,SOL,s*42,-64,14,9);m.b(2,SOL,s*52,62,12,10)
m.sp=[(2,0,-70,'N'),(2,71,2,'E'),(2,-71,2,'O'),(1,0,68,'4')]
m.sn=[(2,-56,-26),(2,56,-26)]
m.zone=[(1,-6,-13,6,-7),(1,-20,14,-10,20),(1,10,14,20,20)]
m.lab=[(1,-56,2,'túnel'),(1,56,2,'túnel'),(1,-14,53,'galería de la mina'),(1,0,-26,'Foso'),(2,0,8,'foso (abierto)'),(2,0,-23,'pasarela'),(2,-42,-64,'silos'),(2,42,-64,'silos'),(2,-52,62,'oficina'),(2,52,62,'molino')]
# ── 4 FUNDICION ──
m=M('4-planta-de-fundicion','Planta de Fundición',55,50,'Interior de una fábrica · 110 × 100 m · 4 entradas','PISO 1 · Hornos, almacenes y base','PISO 2 · Pasarelas y sala de control (a 5 m)');maps.append(m)
m.base=(-11,18,11,34);m.fab=(0,28)
for s in(1,-1):
    for f in(1,2):
        m.r(f,'oven',min(s*12,s*24),-24,max(s*12,s*24),-12);m.r(f,'oven',min(s*12,s*24),0,max(s*12,s*24),10)
        m.w(f,s*35,-49,s*35,49,[(-36,7),(-6,8),(24,7)] if f==1 else [(-32,6),(-6,6),(38,6)])
        m.w(f,s*35,12,s*54,12,[(s*45,7)])
    m.w(1,s*35,-20,s*54,-20,[(s*45,7)])
    m.slab+=[(min(s*26,s*54),-49,max(s*26,s*54),49)]
    m.st+=[(min(s*49,s*54),-14,max(s*49,s*54),-4,'S'),(min(s*28,s*33),12,max(s*28,s*33),22,'S')]
    for x,z,k in((6,-38,LOW),(20,-32,HI),(28,-40,LOW),(6,-28,LOW),(29,-18,LOW),(29,2,HI),(6,-6,LOW),(18,-6,LOW),(6,13,LOW),(18,15,LOW),(22,28,HI),(18,40,LOW),(43,-34,HI),(48,-28,LOW),(42,-12,LOW),(42,4,HI),(44,22,LOW),(48,34,HI),(41,42,LOW)): m.b(1,k,s*x,z,4,1 if k==LOW else 1.2)
    m.b(1,LOW,s*7,18.4,7,.8);m.b(1,LOW,s*10.6,26,.8,7);m.b(1,LOW,s*6,33.6,8,.8)
    for x,z,k in((44,-38,HI),(42,-22,LOW),(42,2,LOW),(44,22,HI),(44,40,LOW),(30,-14,LOW),(30,4,LOW),(20,39,LOW)): m.b(2,k,s*x,z,4,1 if k==LOW else 1.2)
    m.b(2,LOW,s*8,-26.5,8,.8);m.b(2,LOW,s*8,35.4,10,.8)
m.slab+=[(-26,-33,26,-26),(-3.5,-26,3.5,12),(-26,-10,26,-3),(-26,35,26,49)]
m.b(2,LOW,-2,3,2.5,1);m.b(2,LOW,2,-18,2.5,1)
m.sp=[(1,0,-46,'N'),(1,51,-32,'E'),(1,-51,28,'O'),(2,51,-44,'4')]
m.sn=[(2,-30,-44),(2,0,9)]
m.zone=[(1,-6,14.5,6,17.5),(1,-24,20,-14,26),(1,14,20,24,26)]
m.lab=[(1,-18,-18,'horno'),(1,18,-18,'horno'),(1,-18,5,'horno'),(1,18,5,'horno'),(2,-18,-18,'horno'),(2,18,-18,'horno'),(2,-18,5,'horno'),(2,18,5,'horno'),(1,-41,-7,'Vestuarios'),(1,45,8,'Taller'),(1,45,28,'Almacén'),(1,-45,18,'Muelle'),(2,0,45,'Sala de control'),(2,0,24,'(abierto: se ve la base)'),(2,-45,30,'Oficinas'),(2,45,30,'Archivo')]

# ── comprobación de caminos: jefe (radio 0,9 m), celdas de 0,5 m ──
C=.5
def check(m):
    W,D=int(2*m.hx/C),int(2*m.hz/C)
    inn=lambda r,x,z,p=0:r[0]-p<x<r[2]+p and r[1]-p<z<r[3]+p
    ok={}
    for f in(1,2):
        for i in range(W):
            for j in range(D):
                x,z=-m.hx+(i+.5)*C,-m.hz+(j+.5)*C
                a=abs(x)<m.hx-1.4 and abs(z)<m.hz-1.4
                a=a and not any(inn(b[1:],x,z,.9) for b in m.f[f]) and not any(inn(s,x,z) for s in m.st)
                if f==1 and m.rock:
                    a=a and all(any(inn(o,x+dx,z+dz) for o in m.open) for dx in(-.9,.9) for dz in(-.9,.9)) and not any(inn(o,x,z,.9) for o in m.solidUnder)
                if f==2: a=a and any(inn(s,x,z) for s in m.slab) and not any(inn(s,x,z) for s in m.hole)
                if a: ok[f,i,j]=1
    cell=lambda x,z:(int((x+m.hx)//C),int((z+m.hz)//C))
    links=collections.defaultdict(list)
    for n,(x0,z0,x1,z1,d) in enumerate(m.st):
        got=0
        horiz=d in'EW';L=(z0,z1) if horiz else (x0,x1)
        v=L[0]+1
        while v<L[1]-.9:
            e={'E':((x0-1.2,v),(x1+1.2,v)),'W':((x1+1.2,v),(x0-1.2,v)),'S':((v,z0-1.2),(v,z1+1.2)),'N':((v,z1+1.2),(v,z0-1.2))}[d]
            a=(1,)+cell(*e[0]);b=(2,)+cell(*e[1])
            if a in ok and b in ok: links[a].append(b);links[b].append(a);got+=1
            v+=.5
        if not got: print('  ESCALERA SIN CONEXIÓN',n,m.st[n])
    g=(1,)+cell((m.base[0]+m.base[2])/2,(m.base[1]+m.base[3])/2)
    assert g in ok,'base'
    seen={g:0};q=collections.deque([g])
    while q:
        c=q.popleft()
        for n in [(c[0],c[1]+a,c[2]+b) for a,b in((1,0),(-1,0),(0,1),(0,-1))]+links[c]:
            if n in ok and n not in seen: seen[n]=seen[c]+C;q.append(n)
    print(m.name,'jefe:',{s[3]:seen.get((s[0],)+cell(s[1],s[2]),'NO LLEGA') for s in m.sp},'tiradores:',[(s[0],)+cell(s[1],s[2]) in seen for s in m.sn])
    for f in(1,2):
        T=[k for k in ok if k[0]==f];U=[k for k in T if k not in seen]
        print('  piso',f,'m2',len(T)//4,'aislado m2',len(U)/4, [( -m.hx+k[1]*C,-m.hz+k[2]*C) for k in U[:3]])
    for s in m.sp+[ (a,b,c,'T') for a,b,c in m.sn]:
        if (s[0],)+cell(s[1],s[2]) not in ok: print('  punto tapado',s)
# ── dibujo ──
COL={LOW:'#e8a33d',HI:'#c4512d',SOL:'#39424e','train':'#5d7387','oven':'#8c3f2b'}
def draw(m):
    PW=1600;mg=60;S=(PW-2*mg)/(2*m.hx);PH=2*m.hz*S;top=196;gap=90
    H=int(top+2*(PH+gap)+386);o=[]
    a=o.append
    a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{PW}" height="{H}" font-family="Inter"><rect width="100%" height="100%" fill="#f6f4ef"/><defs><pattern id="h" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="14" stroke="#2f7fb5" stroke-width="3" opacity=".45"/></pattern><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#174f2b"/></marker></defs>')
    a(f'<text x="{mg}" y="76" font-size="58" font-weight="800" fill="#1d232b">{m.name}</text><text x="{mg}" y="118" font-size="29" fill="#4b5563">{m.sub}</text>')
    for f in(1,2):
        oy=top+(f-1)*(PH+gap)
        X=lambda x:mg+(x+m.hx)*S
        Z=lambda z:oy+(z+m.hz)*S
        def R(r,fill,ex=''): a(f'<rect x="{X(r[0]):.1f}" y="{Z(r[1]):.1f}" width="{(r[2]-r[0])*S:.1f}" height="{(r[3]-r[1])*S:.1f}" fill="{fill}" {ex}/>')
        a(f'<text x="{mg}" y="{oy-14}" font-size="32" font-weight="700" fill="#1d232b">{m.t1 if f==1 else m.t2}</text>')
        full=(-m.hx,-m.hz,m.hx,m.hz)
        if f==1:
            if m.rock:
                R(full,'#a49a8c')
                for r in m.open:R(r,'#e9e4d8')
                for r in m.solidUnder:R(r,'#a49a8c')
            else:R(full,'#e9e4d8')
        else:
            R(full,'#d3d1cb')
            if m.base:R(m.base,'none','stroke="#8d9097" stroke-width="3" stroke-dasharray="9 7"')
            for r in m.slab:R(r,'#fffdf7')
            # zonas con paso por debajo
            if m.rock:
                for r in[(-60,-20,-42,-12),(-60,-12,-52,48),(-60,48,60,56),(52,-12,60,48),(42,-20,60,-12),(-5,38,5,48),(-10,56,10,72),(-42,-26,42,-20)]:R(r,'url(#h)')
            else:
                for r in m.slab:R(r,'url(#h)')
            for r in m.hole:R(r,'#d3d1cb','stroke="#8d9097" stroke-width="3" stroke-dasharray="9 7"')
        for t in range(-int(m.hx//10)*10,int(m.hx)+1,10):a(f'<line x1="{X(t)}" x2="{X(t)}" y1="{Z(-m.hz)}" y2="{Z(m.hz)}" stroke="#000" opacity=".06"/>')
        for t in range(-int(m.hz//10)*10,int(m.hz)+1,10):a(f'<line y1="{Z(t)}" y2="{Z(t)}" x1="{X(-m.hx)}" x2="{X(m.hx)}" stroke="#000" opacity=".06"/>')
        if f==1:
            for z in m.zone:R(z[1:],'#7fb98a','opacity=".55" rx="6"')
            R(m.base,'#bcd7ee','stroke="#2f6fa5" stroke-width="3"')
        for b in m.f[f]:R(b[1:],COL[b[0]])
        for i,(x0,z0,x1,z1,d) in enumerate(m.st,1):
            R((x0,z0,x1,z1),'#9ed3a8','stroke="#174f2b" stroke-width="2.5"')
            hz=d in'EW';n=int((x1-x0 if hz else z1-z0))
            for k in range(1,n):
                a(f'<line x1="{X(x0+k)}" x2="{X(x0+k)}" y1="{Z(z0)}" y2="{Z(z1)}" stroke="#174f2b" opacity=".35"/>' if hz else f'<line y1="{Z(z0+k)}" y2="{Z(z0+k)}" x1="{X(x0)}" x2="{X(x1)}" stroke="#174f2b" opacity=".35"/>')
            cx,cz=(x0+x1)/2,(z0+z1)/2
            p={'E':(x0+1,cz,x1-1,cz),'W':(x1-1,cz,x0+1,cz),'S':(cx,z0+1,cx,z1-1),'N':(cx,z1-1,cx,z0+1)}[d]
            a(f'<line x1="{X(p[0])}" y1="{Z(p[1])}" x2="{X(p[2])}" y2="{Z(p[3])}" stroke="#174f2b" stroke-width="5" marker-end="url(#a)"/>')
            a(f'<circle cx="{X(cx)}" cy="{Z(cz)}" r="17" fill="#174f2b"/><text x="{X(cx)}" y="{Z(cz)+8}" text-anchor="middle" font-size="23" font-weight="700" fill="#fff">{i}</text>')
        R(full,'none','stroke="#1d232b" stroke-width="9"')
        if f==1:
            x,z=m.fab;a(f'<text x="{X(x)}" y="{Z(z)+16}" text-anchor="middle" font-family="DejaVu Sans" font-size="50" fill="#174a78">★</text>')
            a(f'<text x="{X((m.base[0]+m.base[2])/2)}" y="{Z(m.base[1])+44}" text-anchor="middle" font-size="26" font-weight="800" fill="#174a78">BASE</text>')
        for g,x,z,t in m.lab:
            if g!=f:continue
            dk=t in('horno','silos','oficina','molino')
            a(f'<text x="{X(x)}" y="{Z(z)+8}" text-anchor="middle" font-size="24" font-weight="600" fill="{"#fff" if dk else "#1d232b"}" {"" if dk else "stroke=\"#fffdf7\" stroke-width=\"6\" paint-order=\"stroke\""}>{t}</text>')
        for g,x,z,t in m.sp:
            if g==f:a(f'<circle cx="{X(x)}" cy="{Z(z)}" r="25" fill="#b3202c" stroke="#fff" stroke-width="3"/><text x="{X(x)}" y="{Z(z)+11}" text-anchor="middle" font-size="31" font-weight="800" fill="#fff">{t}</text>')
        for g,x,z in m.sn:
            if g==f:a(f'<rect x="{X(x)-19}" y="{Z(z)-19}" width="38" height="38" rx="6" fill="#6a3d9a" stroke="#fff" stroke-width="3"/><text x="{X(x)}" y="{Z(z)+10}" text-anchor="middle" font-size="27" font-weight="800" fill="#fff">T</text>')
    y=top+2*(PH+gap)-20
    a(f'<rect x="{mg}" y="{y}" width="{20*S}" height="10" fill="#1d232b"/><text x="{mg+20*S+14}" y="{y+14}" font-size="26" fill="#1d232b">20 m · el norte está arriba · cuadrícula de 10 m</text>')
    it=[('<rect width="40" height="12" y="12" fill="#e8a33d"/>','Cobertura media (1 m)'),('<rect width="40" height="16" y="10" fill="#c4512d"/>','Cobertura alta (2,2 m)'),('<rect width="40" height="30" y="3" fill="#39424e"/>','Muro o edificio cerrado'),
    ('<rect width="40" height="30" y="3" fill="#9ed3a8" stroke="#174f2b" stroke-width="2.5"/>','Escalera o rampa (flecha: sube)'),('<rect width="40" height="30" y="3" fill="#7fb98a" opacity=".55"/>','Buen sitio para defensas'),('<rect width="40" height="30" y="3" fill="#fffdf7"/><rect width="40" height="30" y="3" fill="url(#h)"/>','Piso alto con paso por debajo'),
    ('<circle cx="20" cy="18" r="17" fill="#b3202c"/>','Entrada enemiga (4: la cuarta)'),('<rect x="3" y="1" width="34" height="34" rx="6" fill="#6a3d9a"/>','Puesto de Tirador enemigo'),('<rect width="40" height="30" y="3" fill="#bcd7ee" stroke="#2f6fa5" stroke-width="3"/>','Tu base (★ fabricador)'),('<rect width="40" height="30" y="3" fill="#d3d1cb" stroke="#8d9097"/>','Hueco: se ve el piso 1')]+[('<rect width="40" height="30" y="3" fill="%s"/>'%c,t) for k,c,t in(('2','#5d7387','Vagón de tren'),('3','#a49a8c','Roca maciza'),('4','#8c3f2b','Horno')) if m.id[0]==k]
    for i,(g,t) in enumerate(it):a(f'<g transform="translate({mg+(i%3)*500},{y+50+(i//3)*56})">{g}<text x="54" y="28" font-size="25" fill="#1d232b">{t}</text></g>')
    a('</svg>');open(m.id+'.svg','w').write(''.join(o));return PW,H-70
S={}
for m in maps:
    check(m);S[m.id]=draw(m)
json.dump(S,open('sizes.json','w'))
