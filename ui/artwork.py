"""Draw two polished dice as vector UI artwork."""
import math,random
def die(name,tx,ty,size,rot,tilt,az,faces):
    # Project the rounded edges of a unit cube onto the panel.
    az,tilt=map(math.radians,(az,tilt))
    a=(math.cos(az)*size,math.sin(az)*math.sin(tilt)*size)
    b=(-math.sin(az)*size,math.cos(az)*math.sin(tilt)*size)
    c=(0,math.cos(tilt)*size)
    def add(*v):return tuple(map(sum,zip(*v)))
    zero=(0,0)
    def path(pts,r):
        def mix(p,q):return ((1-r)*p[0]+r*q[0],(1-r)*p[1]+r*q[1])
        def fmt(p):return '%.2f %.2f'%p
        s=''
        for i,p in enumerate(pts):
            s+=('M' if not i else 'L')+fmt(mix(p,pts[i-1]))+'Q'+fmt(p)+' '+fmt(mix(p,pts[(i+1)%len(pts)]))
        return s+'Z'
    points=[zero,a,add(a,c),add(a,b,c),add(b,c),b]
    mid=add(a,b,c)
    s=f'<g transform="translate({tx} {ty}) rotate({rot}) translate({-mid[0]/2} {-mid[1]/2})">'
    shell=path(points,.155)
    s+=f'<defs><clipPath id="{name}"><path d="{shell}"/></clipPath></defs><path d="{shell}" fill="#251063" stroke="#1e114e" stroke-width="1.6"/>'
    s+=f'<g clip-path="url(#{name})">'
    for (start,u,v,style),n in zip([(b,a,c,'front'),(a,b,c,'side'),(zero,a,b,'top')],faces):
        s+=f'<g transform="matrix({u[0]} {u[1]} {v[0]} {v[1]} {start[0]} {start[1]})">'
        s+=f'<rect x="-.004" y="-.004" width="1.008" height="1.008" fill="url(#{style})"/>'
        sets={1:[(1,1)],2:[(0,2),(2,0)],3:[(0,0),(1,1),(2,2)],4:[(0,0),(0,2),(2,0),(2,2)],5:[(0,0),(0,2),(2,0),(2,2),(1,1)],6:[(x,y) for x in (0,2) for y in range(3)]}
        for x,y in sets[n]:
            s+=f'<g transform="translate({.245+x*.255} {.245+y*.255})"><circle r=".101" cy=".009" fill="#e5d9ff" opacity=".36"/><circle r=".1" fill="#39208a" opacity=".84"/><circle r=".087" cy=".013" fill="url(#pip)"/></g>'
        s+='</g>'
    for p in (a,b,add(a,b,c)):
        q=add(a,b)
        s+=f'<path d="M{p[0]} {p[1]}L{q[0]} {q[1]}" stroke="#e7dcff" stroke-opacity=".64" stroke-width="1.35"/>'
    s+=f'<path d="{shell}" fill="none" stroke="url(#edge)" stroke-width="6" opacity=".6"/></g><path d="{shell}" fill="none" stroke="url(#edge)" stroke-width="1.5"/></g>'
    return s
def artwork():
    s='''<svg viewBox="0 0 400 220" class="art" aria-hidden="true">
    <defs>
    <linearGradient id="top" x2=".6" y2="1"><stop stop-color="#eee6ff"/><stop offset=".3" stop-color="#c7adff"/><stop offset="1" stop-color="#9168fa"/></linearGradient>
    <linearGradient id="front" x2=".8" y2="1"><stop stop-color="#b998ff"/><stop offset=".52" stop-color="#8752f6"/><stop offset="1" stop-color="#5628be"/></linearGradient>
    <linearGradient id="side" x2="1" y2=".35"><stop stop-color="#45209d"/><stop offset=".64" stop-color="#6730cc"/><stop offset="1" stop-color="#482095"/></linearGradient>
    <linearGradient id="edge" x2=".2" y2="1"><stop stop-color="white"/><stop offset=".5" stop-color="#d0bcff"/><stop offset="1" stop-color="#7037eb"/></linearGradient>
    <linearGradient id="pip" x2=".2" y2="1"><stop stop-color="#c4b0fb"/><stop offset=".6" stop-color="white"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#9761fe" stop-opacity=".54"/><stop offset="1" stop-color="#8550ff" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="199" cy="113" rx="200" ry="145" fill="url(#glow)"/>'''
    for i in range(3):
        s+=f'<ellipse cx="200" cy="116" rx="{156+i*24}" ry="{50+i*10}" stroke="#b799ff" fill="none" stroke-opacity="{.33-.09*i}" transform="rotate(-19 200 116)" stroke-width=".85"/>'
    rng=random.Random(42)
    for _ in range(52):
        s+=f'<circle cx="{rng.randrange(25,370)}" cy="{rng.randrange(10,215)}" r="{rng.uniform(.5,1.5)}" fill="#d8c7ff" opacity=".43"/>'
    for x,y,z in [(67,116,6),(101,51,4),(194,26,7),(304,156,8),(221,178,4),(342,74,4),(99,178,3)]:
        s+=f'<path transform="translate({x} {y}) scale({z/10})" d="M0 -11 Q1 -1 10 0 Q1 1 0 11 Q-1 1 -10 0 Q-1 -1 0 -11" fill="#ece3ff"/>'
    s+=die('far',252,77,66,21,33,37,[3,6,2])+die('near',150,128,89,-19,27,32,[5,3,1])
    return s+'</svg>'
