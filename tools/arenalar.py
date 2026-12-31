"""Arena planlarını src/data/arenas.json dosyasına yazar: python3 tools/arenalar.py
Ölçüler: en yüksek sıçrayış 163, savaşçı boyu 193. Katlar arası en çok 150; altından geçilen kütlede en az 215 boşluk."""
import json,os
F=os.path.join(os.path.dirname(__file__),'../src/data/arenas.json'); old={a['id']:a for a in json.load(open(F))}; out=[]
def P(id,x0,x1,y,look,y2=None,**k):
    d=dict(id=id,x=x0,w=x1-x0,y=y,look=look,**k)
    if y2 is not None: d['y2']=y2
    return d
def M(id,look,top,under): return dict(id=id,look=look,top=top,under=[[top[0][0],under],[top[-1][0],under]])
def arena(id,w,ground,masses,plats,spawns,haz,props,ice=None,**theme):
    t=dict(old[id]['theme']); t.update(theme); t['props']=props
    a=dict(id=id,theme=t,width=w,top=-900,ground=ground,masses=masses,platforms=plats,spawns=spawns,hazards=haz)
    if ice: a['ice']=ice
    out.append(a)
S=lambda b,r,g,n: dict(blue=b,red=r,gold=g,green=n)

arena('smithy',2400,[[0,0],[1640,0],[1860,-150],[2400,-150]],
 [M('ocak','forge',[[900,-300],[960,-330],[1380,-330],[1440,-300]],-222)],
 [P('iskele1',150,470,-145,'wood'),P('iskele2',240,620,-290,'wood'),P('iskele3',120,400,-432,'wood'),P('tahta',660,860,-160,'wood'),P('kiris',640,880,-432,'beam'),
  P('vinc',1040,1300,-472,'beam'),P('sundurma',1490,1690,-150,'wood'),P('kolu',1560,1790,-432,'beam'),P('teras1',1830,2080,-295,'wood'),P('teras2',2060,2300,-435,'wood')],
 S([420,0],[2000,-150],[1170,-330],[760,0]),
 [dict(t='drop',look='anvil',x=1660,y=-330,from_=-432),dict(t='vent',x=1170,y=0,w=96)],
 [['barrel',60],['barrel',104,.86],['rack',520],['target',790],['barrel',1560,.96],['crate',2330],['barrel',2250],['anvil',1010]])
arena('market',2500,[[0,-150],[330,-150],[560,0],[1940,0],[2170,-150],[2500,-150]],
 [M('kemer','arch',[[980,-290],[1110,-320],[1390,-320],[1520,-290]],-222)],
 [P('tezgah1',640,880,-145,'awning'),P('tezgah2',1620,1860,-145,'awning'),P('balkon1',610,900,-290,'balcony'),P('balkon2',1600,1890,-290,'balcony'),P('dam1',110,420,-295,'tile'),P('dam2',2080,2390,-295,'tile'),
  P('dam3',340,620,-432,'tile'),P('dam4',1880,2160,-432,'tile'),P('ip1',930,1210,-462,'rope',rot=True),P('ip2',1290,1570,-462,'rope')],
 S([760,0],[1740,0],[1250,-320],[200,-150]),
 [dict(t='logs',look='barrel',x=230,y=-150,dir=1),dict(t='vat',x=1250,y=-320)],
 [['barrel',930],['sack',1530],['lamp',480],['lamp',2020],['basket',2300],['sack',90],['crate',2420],['barrel',1040,.9]])
arena('bridge',2600,[[0,-330],[280,-330],[470,-190],[720,-180],[900,-40],[1000,0],[1600,0],[1700,-40],[1880,-180],[2130,-190],[2320,-330],[2600,-330]],[],
 [P('kopru1',350,940,-338,'hang',-302),P('kopru2',950,1290,-301,'hang',-286,rot=True),P('kopru3',1310,1650,-286,'hang',-301),P('kopru4',1660,2250,-302,'hang',-338),
  P('kutuk1',1030,1250,-145,'log'),P('kutuk2',1370,1570,-150,'log'),P('ev1',1170,1430,-432,'hut'),P('dal1',800,1040,-448,'hut'),P('dal2',1560,1800,-448,'hut'),P('tepe',1200,1400,-575,'hut')],
 S([250,-330],[2350,-330],[1300,0],[1300,-432]),
 [dict(t='logs',look='log',x=150,y=-330,dir=1),dict(t='logs',look='log',x=2450,y=-330,dir=-1)],
 [['bush',610],['tree',1300,1.9],['rock',1120,.8],['bush',1500],['bush',2010],['tree',60,1.5],['tree',2540,1.5],['rock',1660,.6]])
arena('walls',2500,[[0,-290],[300,-290],[620,0],[1880,0],[2200,-290],[2500,-290]],
 [M('sur','stone',[[800,-292],[1700,-292]],-222)],
 [P('kopru1',470,775,-292,'wood'),P('kopru2',1725,2030,-292,'wood'),P('basamak1',640,785,-146,'wood'),P('basamak2',1715,1860,-146,'wood'),P('hisar1',860,1140,-435,'wood'),P('hisar2',1360,1640,-435,'wood'),
  P('kule',1120,1380,-572,'wood'),P('kule1',60,320,-435,'wood'),P('kule2',2180,2440,-435,'wood'),P('gozcu1',340,580,-560,'wood'),P('gozcu2',1920,2160,-560,'wood')],
 S([250,-290],[2250,-290],[1250,0],[1250,-292]),
 [dict(t='brazier',x=1000,y=-292),dict(t='brazier',x=1500,y=-292),dict(t='drop',look='gate',x=1250,y=-150,from_=-222)],
 [['rack',900],['barrel',1600],['crate',1460],['banner',1250,1,-292],['barrel',60],['crate',2420]])
arena('tourney',2400,[[0,-285],[150,-285],[150,-190],[310,-190],[310,-95],[470,-95],[470,0],[1930,0],[1930,-95],[2090,-95],[2090,-190],[2250,-190],[2250,-285],[2400,-285]],[],
 [P('direk1',590,750,-140,'post'),P('direk2',800,960,-275,'post'),P('direk3',620,780,-410,'post'),P('kursu',1030,1370,-150,'dais'),P('loca',1070,1330,-292,'dais'),P('tente',990,1410,-435,'awning'),P('bayrak',1110,1290,-575,'wood'),
  P('direk4',1650,1810,-140,'post'),P('direk5',1440,1600,-275,'post'),P('direk6',1620,1780,-410,'post'),P('tribun1',170,410,-422,'wood'),P('tribun2',1990,2230,-422,'wood')],
 S([560,0],[1840,0],[1200,0],[1200,-292]),
 [dict(t='drop',look='sack',x=880,y=-450,from_=-640),dict(t='drop',look='sack',x=1520,y=-450,from_=-640)],
 [['lance',1000],['target',840],['lance',1400],['barrel',1880],['banner',230,0],['banner',2170,1]])
arena('snow',2600,[[0,-430],[220,-430],[400,-300],[600,-290],[780,-150],[960,-140],[1120,0],[1700,0],[1700,-130],[1900,-140],[1910,-265],[2180,-280],[2330,-420],[2600,-430]],
 [M('buz','ice',[[1130,-290],[1300,-312],[1560,-302],[1640,-287]],-222)],
 [P('cikinti1',870,1060,-285,'ledge'),P('cikinti2',950,1160,-430,'ledge'),P('cikinti3',620,860,-430,'ledge'),P('cikinti4',1240,1480,-452,'ledge'),P('cikinti5',1700,1870,-280,'ledge'),P('cikinti6',1560,1790,-428,'ledge'),P('cikinti7',1900,2140,-415,'ledge'),P('doruk',1270,1470,-592,'ledge')],
 S([500,-295],[2050,-272],[1400,0],[1400,-306]),
 [dict(t='drop',look='ice',x=1240,y=-165,from_=-222),dict(t='drop',look='ice',x=1520,y=-165,from_=-222),dict(t='logs',look='snow',x=2470,y=-425,dir=-1)],
 [['pine',300,1.3],['rock',690,.8],['pine',2000,1.2],['rock',1660,.7],['pine',60,1.5],['brazier',1800],['pine',2560,1.4]],ice=[1130,1690])
arena('temple',2500,[[0,-90],[200,-90],[320,0],[2180,0],[2300,-90],[2500,-90]],
 [M('tapinak','marble',[[640,-255],[820,-265],[980,-390],[1520,-390],[1680,-265],[1860,-255]],-222)],
 [P('sutun1',440,592,-132,'pillar'),P('sutun2',1908,2060,-132,'pillar'),P('sutun3',160,310,-232,'pillar'),P('sutun4',2190,2340,-232,'pillar'),P('sutun5',340,490,-372,'pillar'),P('sutun6',2010,2160,-372,'pillar'),
  P('lento1',650,860,-408,'lintel'),P('lento2',1640,1850,-408,'lintel'),P('cati1',1030,1240,-535,'lintel',rot=True),P('cati2',1260,1470,-535,'lintel')],
 S([400,0],[2100,0],[1250,0],[1250,-390]),
 [dict(t='drop',look='lamp',x=1250,y=-150,from_=-222,fire=True),dict(t='brazier',x=1250,y=-390)],
 [['column',730,.7],['statue',1000],['urn',1500],['column',1780,.6],['urn',880],['urn',2420],['statue',60]])
arena('foundry',2500,[[0,-285],[280,-285],[280,-145],[560,-145],[560,0],[1940,0],[1940,-145],[2220,-145],[2220,-285],[2500,-285]],
 [M('firin','iron',[[980,-300],[1520,-300]],-225)],
 [P('izgara1',650,880,-145,'grate'),P('izgara2',1620,1850,-145,'grate'),P('izgara3',620,900,-290,'grate'),P('izgara4',1600,1880,-290,'grate'),P('gecit1',370,640,-430,'grate'),P('gecit2',1860,2130,-430,'grate'),P('gecit3',850,1120,-442,'grate'),P('gecit4',1380,1650,-442,'grate'),P('koprubas',1120,1380,-582,'grate')],
 S([420,-145],[2080,-145],[1250,0],[1250,-300]),
 [dict(t='vent',x=770,y=0,w=110),dict(t='vent',x=1730,y=0,w=110),dict(t='drop',look='ladle',x=1250,y=-445,from_=-582,fire=True)],
 [['anvil',1080],['barrel',1420],['brazier',1250],['anvil',160],['crate',2360],['barrel',2130]])
arena('night',2600,[[0,0],[1120,0],[1240,-60],[1360,-60],[1480,0],[2600,0]],
 [M('kat1','stone',[[300,-290],[860,-290]],-222),M('kat2','stone',[[360,-585],[800,-585]],-515),M('kat3','stone',[[1740,-290],[2300,-290]],-222),M('kat4','stone',[[1800,-585],[2240,-585]],-515)],
 [P('basamak1',120,280,-145,'wood'),P('basamak2',880,1040,-145,'wood'),P('basamak3',190,345,-435,'wood'),P('basamak4',815,980,-435,'wood'),P('basamak5',1560,1720,-145,'wood'),P('basamak6',2320,2480,-145,'wood'),P('basamak7',1620,1785,-435,'wood'),P('basamak8',2255,2410,-435,'wood'),
  P('kopru1',875,1180,-291,'hang',-276),P('kopru2',1190,1410,-275,'hang',rot=True),P('kopru3',1420,1725,-276,'hang',-291),P('sur1',860,1130,-578,'wood'),P('sur2',1470,1740,-578,'wood')],
 S([580,0],[2020,0],[1300,-60],[1300,-275]),
 [dict(t='brazier',x=1300,y=-60),dict(t='drop',look='gate',x=580,y=-430,from_=-515),dict(t='drop',look='gate',x=2020,y=-430,from_=-515)],
 [['brazier',60],['barrel',400],['crate',760],['rack',1800],['barrel',2240],['brazier',2540],['rack',440,1,-290],['barrel',2180,1,-290],['banner',580,1,-585],['banner',2020,1,-585]])
arena('hall',2400,[[0,0],[920,0],[980,-70],[1420,-70],[1480,0],[2400,0]],
 [M('galeri1','hall',[[0,-290],[620,-290]],-222),M('galeri2','hall',[[1780,-290],[2400,-290]],-222)],
 [P('basamak1',640,800,-145,'gilt'),P('basamak2',1600,1760,-145,'gilt'),P('taht',1040,1360,-215,'throne'),P('kiris1',690,950,-300,'gilt'),P('kiris2',1450,1710,-300,'gilt'),P('loca1',60,420,-435,'gilt'),P('loca2',1980,2340,-435,'gilt'),
  P('kiris3',470,760,-575,'beam'),P('kiris4',1640,1930,-575,'beam'),P('kiris5',900,1500,-440,'beam')],
 S([500,0],[1900,0],[1200,-215],[1200,-440]),
 [dict(t='drop',look='chandelier',x=850,y=-490,from_=-800),dict(t='drop',look='chandelier',x=1550,y=-490,from_=-800),dict(t='vat',x=330,y=0),dict(t='vat',x=2070,y=0),dict(t='vat',x=520,y=-290),dict(t='vat',x=1880,y=-290)],
 [['candle',700],['candle',1700],['candle',60],['candle',2340],['candle',120,1,-290],['candle',2280,1,-290]])
for a in out:
    for h in a['hazards']:
        if 'from_' in h: h['from']=h.pop('from_')
open(F,'w').write('[\n'+',\n'.join(json.dumps(a,ensure_ascii=False) for a in out)+'\n]\n')
