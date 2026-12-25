"""Gefundene Shoppreise (Websuche 25.12.2026, inkl. MwSt., meist ohne Versand). Aktionen zaehlen nicht, gerechnet wird mit dem Normalpreis.
Schluessel: Position -> (Rechenpreis, Produkt, [(Shop, Preis, Link, Hinweis)])"""
I='https://www.ikea.com/de/de/p/'; H='https://www.hornbach.de/'
MATERIAL={
 'Porenbeton 36,5 cm, Außenwände':(62,'Planstein PP2-0,35, 36,5 cm',[('Hornbach, Palette',61.91,H+'p/porenbeton-planstein-pp2-0-35-600-mm-x-365-mm-x-249-mm-pal-24-st/12270637/','je m²'),('Bausep, Ytong',69.98,'https://www.bausep.de/ytong-porenbeton-planstein-pp2-0-35.html?361=676395','je m²')]),
 'Dämmplatten XPS 12 cm':(22.13,'XPS 300, 120 mm',[('daemmung.shop',22.13,'https://www.daemmung.shop/perimeterdaemmung-xps/xps-300-wlg-035-120-mm.html','je m²'),('daemmstoffshop.de',24.19,'https://www.daemmstoffshop.de/xps/xps-daemmplatten/xps-sl-1250x600x120mm-wls-035-3plpack-225-m2','je m²')]),
 'Betondachsteine':(16.9,'Braas Frankfurter Pfanne',[('Benz24, Classic',16.9,'https://benz24.de/braas-frankfurter-pfanne-klassisch-rot-classic-2.html','je m²'),('Benz24, Protegon grau',19.8,'https://benz24.de/braas-frankfurter-pfanne-protegon-matt-3.html','je m²')]),
 'Dachfenster 78 × 118 cm mit Eindeckrahmen':(619,'Velux GGU MK06 Thermo, dazu 120 € für den Eindeckrahmen geschätzt',[('Bauhaus',499,'https://www.bauhaus.info/schwingfenster/velux-schwingfenster-ggu-mk06-0070-thermo/p/23671643','ohne Rahmen'),('billiger.de',547,'https://www.billiger.de/products/1043420758-velux-schwingfenster-ggu-mk06-78-x-118-cm-grau','ohne Rahmen'),('Dach-Paulus',872.27,'https://www.dach-paulus.de/velux-ggu-mk06-0070-78x118-thermo_135018_p.dpage?cag=4483449','ohne Rahmen')]),
 'Dämmung zwischen und unter den Sparren':(21,'Klemmfilz 035, 200 mm, dazu 8 € je m² für die Lage unter den Sparren geschätzt',[('Bausep, Climowool',12.99,'https://www.bausep.de/climowool-kf2-klemmfilz-035.html?361=675965','je m²'),('Hornbach, Isover',20.25,H+'p/isover-klemmfilz-ultimate-zwischensparrendaemmung-fuer-steildach-wlg-035-2800-mm-x-1200-mm-x-200-mm/5661490/','je m²')]),
 'Gipsplatten mit Lattung':(14,'Knauf GKB 12,5 mm, dazu 9,50 € je m² für Latten, Schrauben, Spachtel geschätzt',[('Hornbach',4.42,H+'p/knauf-gipskartonplatte-bauplatte-gkb-2000-mm-x-1250-mm-x-12-5-mm/3286520/','je m², nur Platte'),('NUMIQ Vergleich',4.4,'https://numiq.com/de/baustoffe/gipskartonplatten/','je m², nur Platte')]),
 'Kabel NYM 3 × 1,5':(.93,'100-m-Ring',[('Preisvergleich billiger.de',.87,'https://www.billiger.de/topics/15078-nym-j-3x1-5-mantelleitung','je m'),('ekabel24',.93,'https://ekabel24.de/Kabel-und-Leitungen/Mantelleitung-NYM-J/Mantelleitung-NYM-J-1-5-mm2/15/NYM-J-3x1-5-mm2-Mantelleitung-100m','je m')]),
 'Kabel NYM 5 × 2,5 (Herd, Wärmepumpe)':(2.07,'100-m-Ring',[('ekabel24',2.07,'https://ekabel24.de/nym-j-5x2-5-mm2-mantelleitung-100m/nymj05025-100','je m'),('Zählerschrankexpert',2.2,'https://zaehlerschrankexpert.de/produkt/mantelleitung-nym-j-5x25mm%C2%B2-100m-ring/','je m'),('KabelScheune',2.75,'https://www.kabelscheune.de/NYM-Mantelleitung/Mantelleitung-NYM-J-5x2-5-mm-100-m.html','je m')]),
 'Vinyl oder Laminat mit Unterlage':(20,'Klick-Vinyl, dazu 3 € je m² für die Unterlage geschätzt',[('Hornbach, Laminat 8 mm',14.95,H+'c/bodenbelaege-fliesen/laminat/S87/f/St%C3%A4rke=8.0','je m²'),('Hornbach, Klick-Vinyl',16.95,H+'c/bodenbelaege-fliesen/vinylboeden/klick-vinyl/S27566/','je m²')]),
 'Luft-Wasser-Wärmepumpe mit Speicher':(10429,'Bosch 5800i, 5 kW mit Warmwasser- und Pufferspeicher',[('isolarpro.de',9793.7,'https://isolarpro.de/products/5-kw-bosch-monoblock-5800i-aw-komplettsystem-mit-kompaktmodul-warmwasser-und-puffers','MwSt. prüfen'),('woba-solar.de',10429,'https://www.woba-solar.de/products/bosch-monoblock-5800i-aw-5-kw-luft-warmepumpe-komplettsystem-mit-kompaktmodul-warmwasser-und-pufferspeicher',''),('heizbude.de, anderes Bosch-Paket',10571.98,'https://www.heizbude.de/waermepumpen/luft-wasser-waermepumpe/luftwaermepumpen-paket-bopa-cs732-cs7001i-aw-5-or-s-awe9-bh120-5-wh290-von-bosch-7739623740-hb-219088','')]),
}
FENSTER=('Kunststofffenster, Preis nach Fläche umgerechnet',[('fenster-jetzt.de, 130 × 130 cm, 3-fach',348.3,'https://www.fenster-jetzt.de/288-zweifluegelige-fenster-kunststofffenster','Vergleichsgröße'),('Hornbach, 140 × 135 cm',477,H+'s/Zweifl%C3%BCgelige%20Fenster','Verglasung prüfen')])
PAX=[  # Teil, Anzahl, Preis, Link
 ('PAX Korpus 100 × 58 × 236 cm, weiß',1,100,I+'pax-korpus-kleiderschrank-weiss-80458207/'),
 ('PAX Korpus 75 × 58 × 236 cm, weiß',1,90,I+'pax-korpus-kleiderschrank-weiss-90458235/'),
 ('KOMPLEMENT Schublade 100 × 58 cm',3,35,I+'komplement-schublade-weiss-90246352/'),
 ('KOMPLEMENT Boden 100 × 58 cm',2,15,I+'komplement-boden-weiss-70277957/'),
 ('KOMPLEMENT Boden 75 × 58 cm',3,10,I+'komplement-boden-weiss-90277961/'),
 ('KOMPLEMENT Kleiderstange 100 cm',1,10,I+'komplement-kleiderstange-weiss-30256891/'),
 ('KOMPLEMENT Kleiderstange 75 cm',1,7,I+'komplement-kleiderstange-weiss-40256895/'),
]
EINR={
 ('Wohnen','Sofa, 2 bis 3 Sitze'):(229,'KLIPPAN Vissle grau, 180 cm',[('IKEA',229,I+'klippan-2er-sofa-vissle-grau-s79010614/',''),('IKEA, Bomstad schwarz, 177 cm',299,I+'klippan-2er-sofa-bomstad-schwarz-40399314/','')]),
 ('Wohnen','Couchtisch'):(19.99,'LACK, 90 × 55 cm',[('IKEA',19.99,I+'lack-couchtisch-weiss-90449905/','')]),
 ('Wohnen','TV-Möbel'):(85,'BESTÅ, 180 × 40 cm',[('IKEA, Eiche',85,I+'besta-tv-bank-eicheneff-wlas-60474072/','zuletzt für 70 €'),('IKEA, weiß mit Türen',189,I+'besta-tv-bank-mit-tueren-weiss-lappviken-weiss-s89330691/','zuletzt für 135 €')]),
 ('Wohnen','Fernseher'):(350.99,'Hisense 55A6S, 55 Zoll',[('Lidl, CHIQ',299,'https://www.netzwelt.de/schnaeppchen/262339-woche-lidl-55-zoll-qled-tv-stark-reduziert-experte-sagt-preis-schlagen.html','Aktion'),('Lidl, Hisense',350.99,'https://www.netz-trends.de/fernseher-55-zoll-lidl-dezember-2026/',''),('Lidl, Samsung',379,'https://www.netz-trends.de/fernseher-55-zoll-lidl-dezember-2026/','')]),
 ('Essen','Esstisch'):(299,'VOXLÖV Bambus, 180 × 90 cm',[('IKEA',299,'https://www.ikea.com/de/de/cat/esstische-21825/f/massivholz-esstische-f-materials--50788/','')]),
 ('Essen','Stühle'):(39.99,'TEODORES weiß',[('IKEA',39.99,I+'teodores-stuhl-weiss-90350937/','je Stück')]),
 ('Schlafzimmer','Doppelbett mit Lattenrost'):(269,'MALM hoch, weiß, mit 2 Lattenrosten LURÖY',[('IKEA, Bett',219,I+'malm-bettgestell-hoch-weiss-s29931600/',''),('IKEA, Lattenrost 90 × 200',25,I+'luroey-federholzrahmen-90160211/','je Stück')]),
 ('Schlafzimmer','Matratzen'):(149,'ÅBYGDA Schaum, 90 × 200 cm',[('IKEA',149,I+'abygda-schaummatratze-mittelfest-weiss-50481493/',''),('IKEA, VESTERÖY Federkern',179,I+'vesteroey-taschenfederkernmatratze-mittelfest-hellblau-40450500/','zuletzt für 139 €')]),
 ('Ankleide','Kleiderschrank'):(sum(n*p for _,n,p,_ in PAX),'PAX offen, 175 × 58 × 236 cm, Teile siehe Blatt Kleiderschrank',[('IKEA, alle Teile',sum(n*p for _,n,p,_ in PAX),PAX[0][3],'')]),
 ('Ankleide','Niedriges Regal unter der Schräge'):(129,'KALLAX, 147 × 147 × 39 cm',[('IKEA',129,'https://www.ikea.com/de/de/cat/kallax-regale-58285/?page=4','')]),
 ('Kinder-/Gästezimmer','Kleiderschrank'):(119,'KLEPPSTAD, 117 × 55 × 176 cm',[('IKEA',119,I+'kleppstad-kleiderschrank-mit-3-tueren-weiss-00441758/','zuletzt für 99,99 €'),('IKEA, BRIMNES',149,I+'brimnes-kleiderschrank-3-tuerig-schwarz-60407577/','zuletzt für 129 €')]),
 ('Kinder-/Gästezimmer','Schreibtisch'):(39.99,'LAGKAPTEN / ADILS, 120 × 60 cm',[('IKEA',39.99,I+'lagkapten-adils-schreibtisch-weiss-anthrazit-weiss-s49508403/','')]),
 ('Flur mit Arbeitsplatz','Schreibtisch'):(44.99,'LAGKAPTEN / ADILS, 140 × 60 cm',[('IKEA',44.99,'https://www.ikea.com/de/de/cat/schreibtischsysteme-47423/','')]),
 ('Bad','Waschtisch-Unterschrank'):(169,'HAVBÄCK mit Schubladen, 80 × 48 cm',[('IKEA',169,I+'havbaeck-waschbeckenschrank-mit-schubladen-weiss-40535024/',''),('IKEA, ÄNGSJÖN',209,I+'aengsjoen-waschbeckenschrank-mit-schubladen-eichenachbildung-70535089/','')]),
 ('Bad','Spiegelschrank mit Licht'):(89.99,'ENHET, 80 cm, ohne Licht',[('IKEA',89.99,I+'enhet-spiegelschrank-mit-tueren-weiss-80623047/',''),('IKEA, FAXÄLVEN mit Licht',289,I+'faxaelven-spiegelschrank-mit-beleuchtung-braun-eichenachbildung-s69516708/','')]),
 ('Technik, Waschmaschine','Waschmaschine'):(319.99,'8 kg',[('Kaufland',319.99,'https://www.kaufland.de/c/waschmaschinen/8-kg/~34101/ref-2991=8/','günstigstes Modell'),('expert, Bauknecht',499,'https://www.expert.de/shop/unsere-produkte/haushalt-kuche/waschen-trocknen-bugeln-nahen/waschmaschinen?kapazitaet-in-kg=8%3A8&s=waschmaschine-8-kg','')]),
 ('Technik, Waschmaschine','Wärmepumpentrockner'):(461.53,'Beko DS843F3G0, 8 kg',[('Joybuy, Comfee',267,'https://preis-king.com/comfee-waermepumpentrockner-8kg/','Aktion mit Gutschein'),('MediaMarkt',309,'https://www.mediamarkt.de/de/list/waermepumpentrockner-8-kg','evtl. abgelaufen'),('eBay, Beko',461.53,'https://www.ebay.de/p/7041368781','')]),
}
def material(R):
    n=0
    for r in R:
        v=MATERIAL.get(r[1]); r.append([])
        if v: r[4]=v[0]; r[7]=v[1]; r[8]=v[2]; n+=1
        elif r[1].startswith('Fenster '): r[7],r[8]=FENSTER
    assert n==len(MATERIAL),n
    return R
def einr(L):
    A=[]; n=0
    for e in L:
        e=list(e)+[[]]; v=EINR.get((e[0],e[1]))
        if v: e[4]=v[0]; e[5]=max(e[5],v[0]); e[2]=v[1]; e[7]=v[2]; n+=1
        A.append(e)
    assert n==len(EINR),n
    return A
