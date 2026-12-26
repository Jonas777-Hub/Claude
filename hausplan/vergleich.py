"""Gefundene Shoppreise (Websuche 25. und 26.12.2026, inkl. MwSt., meist ohne Versand). Aktionen zaehlen nicht, gerechnet wird mit dem Normalpreis.
Schluessel: Position -> (Rechenpreis, Produkt, [(Shop, Preis, Link, Hinweis)])"""
I='https://www.ikea.com/de/de/p/'; H='https://www.hornbach.de/'
MATERIAL={
 'Porenbeton 36,5 cm, Außenwände':(62,'Planstein PP2-0,35, 36,5 cm',[('Hornbach, Palette',61.91,H+'p/porenbeton-planstein-pp2-0-35-600-mm-x-365-mm-x-249-mm-pal-24-st/12270637/','je m²'),('Bausep, Ytong',69.98,'https://www.bausep.de/ytong-porenbeton-planstein-pp2-0-35.html?361=676395','je m²')]),
 'Dämmplatten XPS 12 cm':(22.13,'XPS 300, 120 mm',[('daemmung.shop',22.13,'https://www.daemmung.shop/perimeterdaemmung-xps/xps-300-wlg-035-120-mm.html','je m²'),('daemmstoffshop.de',24.19,'https://www.daemmstoffshop.de/xps/xps-daemmplatten/xps-sl-1250x600x120mm-wls-035-3plpack-225-m2','je m²')]),
 'Betondachsteine':(16.9,'Braas Frankfurter Pfanne',[('Benz24, Classic',16.9,'https://benz24.de/braas-frankfurter-pfanne-klassisch-rot-classic-2.html','je m²'),('Benz24, Protegon grau',19.8,'https://benz24.de/braas-frankfurter-pfanne-protegon-matt-3.html','je m²')]),
 'Dachfenster 78 × 118 cm mit Eindeckrahmen':(654,'Velux GGU MK06 Thermo 499 € und Eindeckrahmen EDW MK06 155 €',[('Bauhaus, Fenster',499,'https://www.bauhaus.info/schwingfenster/velux-schwingfenster-ggu-mk06-0070-thermo/p/23671643',''),('Bauhaus, Rahmen',155,'https://www.bauhaus.info/dachfensterzubehoer/velux-eindeckrahmen-edw-2000-mk06/p/23674147',''),('Dachgewerk, Rahmen',156,'https://www.dachgewerk.de/VELUX/Eindeckrahmen-Ziegel-hochWelle-EDW-MK06-2000-inklusive-Daemm-und-Anschluss-Set-BDX-Alu','')]),
 'Dämmung zwischen und unter den Sparren':(21,'Klemmfilz 035, 200 mm, dazu 8 € je m² für die Lage unter den Sparren geschätzt',[('Bausep, Climowool',12.99,'https://www.bausep.de/climowool-kf2-klemmfilz-035.html?361=675965','je m²'),('Hornbach, Isover',20.25,H+'p/isover-klemmfilz-ultimate-zwischensparrendaemmung-fuer-steildach-wlg-035-2800-mm-x-1200-mm-x-200-mm/5661490/','je m²')]),
 'Gipsplatten mit Lattung':(14,'Knauf GKB 12,5 mm, dazu 9,50 € je m² für Latten, Schrauben, Spachtel geschätzt',[('Hornbach',4.42,H+'p/knauf-gipskartonplatte-bauplatte-gkb-2000-mm-x-1250-mm-x-12-5-mm/3286520/','je m², nur Platte'),('NUMIQ Vergleich',4.4,'https://numiq.com/de/baustoffe/gipskartonplatten/','je m², nur Platte')]),
 'Kabel NYM 3 × 1,5':(.93,'100-m-Ring',[('Preisvergleich billiger.de',.87,'https://www.billiger.de/topics/15078-nym-j-3x1-5-mantelleitung','je m'),('ekabel24',.93,'https://ekabel24.de/Kabel-und-Leitungen/Mantelleitung-NYM-J/Mantelleitung-NYM-J-1-5-mm2/15/NYM-J-3x1-5-mm2-Mantelleitung-100m','je m')]),
 'Kabel NYM 5 × 2,5 (Herd, Wärmepumpe)':(2.07,'100-m-Ring',[('ekabel24',2.07,'https://ekabel24.de/nym-j-5x2-5-mm2-mantelleitung-100m/nymj05025-100','je m'),('Zählerschrankexpert',2.2,'https://zaehlerschrankexpert.de/produkt/mantelleitung-nym-j-5x25mm%C2%B2-100m-ring/','je m'),('KabelScheune',2.75,'https://www.kabelscheune.de/NYM-Mantelleitung/Mantelleitung-NYM-J-5x2-5-mm-100-m.html','je m')]),
 'Vinyl oder Laminat mit Unterlage':(20,'Klick-Vinyl, dazu 3 € je m² für die Unterlage geschätzt',[('Hornbach, Laminat 8 mm',14.95,H+'c/bodenbelaege-fliesen/laminat/S87/f/St%C3%A4rke=8.0','je m²'),('Hornbach, Klick-Vinyl',16.95,H+'c/bodenbelaege-fliesen/vinylboeden/klick-vinyl/S27566/','je m²')]),
 'Luft-Wasser-Wärmepumpe mit Speicher':(10429,'Bosch 5800i, 5 kW mit Warmwasser- und Pufferspeicher',[('isolarpro.de',9793.7,'https://isolarpro.de/products/5-kw-bosch-monoblock-5800i-aw-komplettsystem-mit-kompaktmodul-warmwasser-und-puffers','MwSt. prüfen'),('woba-solar.de',10429,'https://www.woba-solar.de/products/bosch-monoblock-5800i-aw-5-kw-luft-warmepumpe-komplettsystem-mit-kompaktmodul-warmwasser-und-pufferspeicher',''),('heizbude.de, anderes Bosch-Paket',10571.98,'https://www.heizbude.de/waermepumpen/luft-wasser-waermepumpe/luftwaermepumpen-paket-bopa-cs732-cs7001i-aw-5-or-s-awe9-bh120-5-wh290-von-bosch-7739623740-hb-219088','')]),
}
BETON=('Listenpreise 196 € und 182,50 € netto, hier mit MwSt., frei Baustelle, Kleinmengen kosten mehr',[('TBG Naabbeton',233.24,'https://www.heidelbergmaterials.de/system/files/2025-11/Preisliste%20TBG_Transportbeton-Naabbeton_2026.pdf','je m³'),('Schwarzenbeck',217.18,'https://www.schwarzenbeck.de/wp-content/uploads/preisliste-transportbeton.pdf','je m³')])
MATERIAL.update({
 'Abwasserrohre KG 110/125':(8,'KG-Rohr DN 125, 2 m, dazu 3,37 € je m für Bögen und Abzweige geschätzt',[('Hornbach DN 125',4.63,H+'p/kg-rohr-dn-125-2000-mm/267505/','je m'),('Hornbach DN 110',3.23,H+'p/kg-rohr-dn-110-2000-mm/267301/','je m')]),
 'Fundamenterder':(6.09,'Runddraht Edelstahl V4A, 10 mm',[('Elektroland24, OBO',6.09,'https://www.elektroland24.de/elektroinstallation/blitzschutz-erdung/fundamenterder/','je m')]),
 'Mehrsparten-Hauseinführung':(779.95,'Hauff MSH Basic, 4 Anschlüsse, ohne Keller',[('Bayernwerk-Shop',779.95,'https://www.bayernwerk-shop.de/hauff-4-spartenhauseinfuehrung-fuer-gebaeude-ohne-keller-','vorher Versorger fragen'),('Syna-Shop, Doyma',679.95,'https://www.syna-shop.de/p/doyma-hauseinfuehrung-rohbauset-fuer-bodenplatte-4-sparte_SYN-PR10025.1','nur Syna-Gebiet')]),
 'Beton C25/30, 25 cm':(233.24,*BETON),'Beton C25/30 auf die Decke':(233.24,*BETON),
 'Abdichtung Bitumenbahn':(8.5,'G200 S4, dazu 1,51 € je m² für Voranstrich und Gas geschätzt',[('Baudiscount',5.7,'https://www.baudiscount-paderborn.de/p/bitumenbahn-g200-s4-feinbestreut-5m','je m²'),('Hornbach, Quandt',6.99,H+'p/quandt-bitumen-schweissbahn-elefantenhaut-g200-s4-talkumiert-schwarz-5-m-x-1-m-rolle-5-m/3879487/','je m²')]),
 'Kalksandstein oder Porenbeton 17,5 cm':(36.8,'Porenbeton 17,5 cm, 5,50 € je Stein',[('Hornbach',36.8,H+'c/baustoffe/rohbau/steine-und-stuerze/porenbetonsteine/S22036/','je m²')]),
 'Porenbeton 11,5 cm':(25.1,'Planstein PP4-0,5, 11,5 cm',[('Hornbach',25.1,H+'p/porenbeton-planstein-pp4-0-5-600-mm-x-115-mm-x-249-mm-pal-78-st/12270625/','je m²')]),
 'Dünnbettmörtel 25 kg':(18.45,'Precit hell, für Porenbeton',[('Hornbach, Precit',18.45,H+'p/precit-duennbettmoertel-hell-25-kg/12578302/','je Sack'),('Hornbach, Ytong',35.85,H+'p/ytong-duennbettmoertel-fix-n-241-25-kg/3820089/','je Sack')]),
 'Unterdeckbahn':(2,'Unterspannbahn, dazu 0,73 € je m² für Klebeband geschätzt',[('BMD Baustoffe',1.27,'https://www.bmd-baustoffe.de/Unterspannbahnen','je m²')]),
 'Dachlatten und Konterlatten':(1.15,'Latte S10, 30 × 50 mm',[('Hornbach',1.15,H+'p/latte-s10-fichte-saegerau-30x50x4000-mm/10526450/','je m')]),
 'Firststeine mit Lüftungsband':(39,'Braas Firststein, 2,5 Stück je m, dazu 7,80 € je m für das Band geschätzt',[('Benz24, rot',12.47,'https://benz24.de/braas-firststein-firstklammer-protegon-matt-2.html','je Stück'),('Bausep',10.17,'https://www.bausep.de/braas-frankfurter-pfanne-firststein-inkl-firstklammer-protegon-matt.html','je Stück')]),
 'Ortgang':(47,'Braas Giebelstein, 3 Stück je m',[('Benz24, rechts',15.65,'https://benz24.de/braas-frankfurter-pf-classic-novo-3.html','je Stück'),('Benz24, links',15.32,'https://benz24.de/braas-frankfurter-pf-classic-novo-2.html','je Stück')]),
 'Dachrinne':(24,'Zink 333, dazu 6,24 € je m für Halter und Endstücke geschätzt',[('Dachdecker-Shop',17.76,'https://www.dachdecker-shop.de/dachrinne-und-fallrohre/dachrinnen-fallrohre/zink-dachrinne-halbrund-333-6tlg-3m_401718_1230','je m'),('Layer Großhandel',19.21,'https://shop.layer-grosshandel.de/_installationsmaterial/dachzubehoer/dachrinnen-titanzink/dachrinne-halbrund-titanzink-33er-lichte-weite-153-mm-lagerlaenge-6-mtr.html','je m')]),
 'Fallrohre':(20,'Titanzink DN 100, dazu 4,81 € je m für Bögen und Schellen geschätzt',[('Dachrinnen-Shop, 5 × 2 m',15.19,'https://www.dachrinnen-shop.de/Dachrinnen-und-Anbauteile/Dachentwaesserung-aus-Titanzink/Fallrohre-verschied-Varianten/Titanzink-Fallrohre-O-DN100/5er-Pack-Titanzink-Fallrohr-DN100-rund-Laenge-2-Meter::17557.html','je m')]),
 'Vordach am Eingang':(319,'Glasvordach 150 × 90 cm',[('Hornbach, Home Deluxe',319,H+'p/home-deluxe-glasvordach-klarglas-masse-150-x-90-cm-verbundsicherheitsglas-vsg-verschiedene-groessen-v2a-rostfreies-edelstahlzubehoer/12092121/',''),('Hornbach, Glaswerk Westfalen',469,H+'p/glaswerk-westfalen-lb-150x90-cm-klarglas-glasvordach-inkl-halter/12426533/','')]),
 'Hebe-Schiebetür 2,40 × 2,25 m, EG Süd':(3868,'Kunststoff, 2,40 × 2,20 m',[('fensterversand.com',3868,'https://www.fensterversand.com/hebeschiebetueren/preis.php','Verglasung prüfen'),('Fenstermaxx24',4442.36,'https://www.fenstermaxx24.com/produkt/hebe-schiebetuer-kunststoff-weiss/','ab-Preis, 3-fach')]),
 'Haustür 1,10 × 2,20 m':(1499,'Alu, einbruchhemmend RC2, 110 × 210 cm',[('JWC Germany',1499,'https://www.jwc-germany.de/ECO-SECURE-Modell-02-Lager-Aluminium-Haustuer-anthrazit-RC2-Klarglasstreifen-Edelstahlapplikationen','10 cm niedriger als im Plan')]),
 'Brandschutztür zur Garage':(566.44,'Hörmann T30, 87,5 × 200 cm',[('tuerenundklappen.de',566.44,'https://www.tuerenundklappen.de/Hoermann-T30-1-H3D-Feuerschutztuer-875-mm-x-2000-mm',''),('HaBeFa',470,'https://www.habefa.de/shop/artikel/t30_1_h_3_od_hoermann_einfluegelig_brandschutztuer_feuerschutztuer_875_mm_x_2000_mm_express_4097.html','Aktion')]),
 'Fensterbänke innen und außen':(64,'Außen Alu 34,34 €, innen Kunststoff 19,40 €, dazu 10 € Zubehör geschätzt',[('Juramondo, außen 1,5 m',34.34,'https://juramondo.de/Aluminium-Fensterbank-silber-EV1-150-mm-Ausladung-ohne-Abschluss-1500-mm',''),('Fensterbank-Profi, innen 1 m',19.4,'https://www.fensterbank-profi.de/fensterbaenke-innen-weiss','')]),
 'Innentüren mit Zarge':(237.9,'LEBO CPL weiß, Set mit Zarge und Drücker',[('deinetuer.de',237.9,'https://www.deinetuer.de/komplettsets-tueren/komplettsets-innentueren/weisse-komplettsets-innentueren.html',''),('deinetuer.de, HUGA',264.9,'https://www.deinetuer.de/komplettsets-tueren/komplettsets-innentueren/weisse-komplettsets-innentueren.html','')]),
 'Putz mit Gewebe und Farbe':(15,'Silikonharzputz und Gewebe, dazu 5,50 € je m² für den Grundputz geschätzt',[('NUMIQ, Baumit Putz 25 kg',75.25,'https://numiq.com/de/baustoffe/putz/','je Eimer'),('NUMIQ, Gewebe 50 m²',80.55,'https://numiq.com/de/baustoffe/putz/','je Rolle')]),
 'Dampfbremse mit Klebeband':(2.45,'Folie 100 m², dazu 1,50 € je m² für Klebeband geschätzt',[('Hornbach, Precit',.95,H+'p/precit-pe-dampfbremsfolie-2-m-x-50-m-rolle-100-m/8434575/','je m²')]),
 'Innenputz':(5,'Knauf MP75 L, 1 Sack für rund 3 m², dazu 1,20 € je m² für Profile geschätzt',[('Hornbach, 30 kg',11.35,H+'p/knauf-mp75-l-gipsmaschinenputz-leicht-30-kg/261110/','je Sack')]),
 'Bodendämmung mit Trittschall':(11.53,'EPS 80 mm und Trittschallplatte 30 mm',[('daemmung.shop, 80 mm',7.04,'https://www.daemmung.shop/daemmung-aus-eps-styropor/mehrzweckdaemmplatten-eps100-eps-deo-dm-wls-035/dach-u-bodendaemmplatte-eps-100-wlg-035-80-mm.html','je m²'),('Hornbach, Trittschall',4.49,H+'shop/Styropor-Trittschalldaemmplatte-EPS-035-DES-30-2/8851061/artikel.html','je m²')]),
 'Fußbodenheizung':(18,'Set für 100 m² mit Verteiler und Antrieben, dazu 3 € je m² für Regler geschätzt',[('Renovio, 1.500 € für 100 m²',15,'https://renovio.de/products/100-m-komplettset-tackersystem','je m²'),('heima24, 1.180,90 € für 100 m²',11.81,'https://www.heima24.de/fussbodenheizung/100-m-fussbodenheizung-set-tackersystem-daemmstaerke-30-3-mm-alu-verbundrohr-16-x-2-mm-heizung.html','je m²')]),
 'Lüftungsgeräte in der Wand':(693,'inVENTer iV14-Zero mit Wärmerückgewinnung',[('inVENTer',693,'https://www.inventer.de/wissen/dezentrale-wohnraumlueftung/dezentrale-lueftungsanlage-kosten/','Beispielpreis')]),
 'WC mit Spülkasten':(354.9,'Geberit Duofix mit Grohe-WC, spülrandlos',[('HSI-Expert',354.9,'https://www.hsi-expert.de/Geberit-Duofix-Vorwandelement-mit-Grohe-WC-spuelrandlos-Komplett-Set','')]),
 'Waschbecken mit Armatur':(165,'Duravit DuraStyle Basic 60 cm, dazu 100 € für Armatur und Abfluss geschätzt',[('Hornbach',64.95,H+'c/bad-sanitaer/badkeramik/waschbecken/S481/','nur Becken')]),
 'Dusche mit Glaswand und Armatur':(783,'Glaswand 90 cm und hansgrohe Vernis mit Thermostat, dazu 350 € für Ablauf und Abdichtung geschätzt',[('Ozean Sanitär, Glas',133.99,'https://ozeansanitaer.de/products/walk-in-duschwand-h200cm-dusche-90',''),('Hornbach, Duschsäule',299,H+'c/bad-sanitaer/badarmaturen/duscharmaturen/S3585/f/Marke=hansgrohe','')]),
 'Schiebetür in der Wand, Schlafzimmer zur Ankleide':(493.95,'Einbaukasten Eclisse UNICO EF und weißes Türblatt Pertura 73,5 cm. Ob Kasten und Blatt zusammenpassen, im Laden bestätigen lassen',[('trockenbauspezialist.de, Kasten',344.95,'https://www.trockenbauspezialist.de/Eclisse-UNICO-EF-Schiebetuerelement-fuer-Trockenbau','ab'),('Hornbach, Türblatt',149,H+'p/schiebetuerblatt-pertura-weisslack-typ-42-00-73-5x198-5-cm-fuer-system-eclisse-syntesis-inkl-griffmuschel/10364444/','')]),
 'Freistehende Badewanne mit Armatur':(999,'Home Deluxe Leni, weiß, 170 × 80 cm, mit schwarzer Armatur und Abfluss',[('Hornbach',999,H+'p/home-deluxe-freistehende-badewanne-leni-weiss-mit-schwarzer-armatur-masse-ca-170-x-80-x-58-cm-fuellmenge-235-liter-inkl-ueberlaufschutz-siphon-und-verschluss-i-spa-fuer-2-personen/12170772/',''),('OBI, Bernstein Belaqua',848.9,'https://www.obi.de/p/2191117091628/bernstein-freistehende-badewanne-belaqua-acryl-weiss-matt-170x80-cm','ohne Armatur'),('Hornbach, Standarmatur allein',179,H+'p/home-deluxe-design-standarmatur-sky-matt-schwarz-hoehe-112-cm-inkl-handbrause-i-freistehende-armatur-wannenbrause-wanneneinlass/12170703/','')]),
 'Zählerschrank mit Sicherungen':(1698.36,'Komplett bestückt und verdrahtet, 2 Zähler',[('zaehlerschrank24.de',1698.36,'https://www.zaehlerschrank24.de/zaehlerschrank-einfamilienhaus-2-ehz-zahler-verteiler-komplett-bestuckt-und-verdrahtet.html',''),('eBay, für Wärmepumpe',1399,'https://www.ebay.de/itm/323879356273','')]),
 'Leerrohr 25 mm':(.79,'100-m-Ring',[('zaehlerschrank24.de',.79,'https://www.zaehlerschrank24.de/leerrohr-flexibel-dn25-espm-m25.html','je m'),('KabelScheune',1.07,'https://www.kabelscheune.de/Leerrohr-Wellrohr-flexibel/Wellrohr-Leerrohr-flexibel-320-N-schwarz-M25-100-m.html','je m')]),
 'Unterputzdosen mit Schlitzen':(.67,'Kaiser 1556-04, tief',[('zaehlerschrank24.de',.67,'https://www.zaehlerschrank24.de/installationsmaterial/unterputzdose.html','je Stück')]),
 'Steckdosen':(5.5,'Busch-Jaeger Reflex SI, dazu 1,51 € für den Rahmen geschätzt',[('Hornbach',3.99,H+'p/busch-jaeger-20-euc-214-steckdose-reflex-si-alpinweiss/3068164/',''),('Obi über moebel.de',4.09,'https://www.moebel.de/p/14a4b2d89a780f5d24995dedb16d15c8','')]),
 'Schalter':(5.85,'Busch-Jaeger Reflex SI, 10er-Set 58,50 €',[('Geizhals',5.85,'https://geizhals.de/busch-jaeger-reflex-si-wechselschalter-10er-set-alpinweiss-a3723993.html','Stand März 2026')]),
 'Netzwerkkabel Cat 7':(1.08,'Duplex, 250 m für 269,90 €',[('best-de.tv',1.08,'https://best-de.tv/products/cat-7-verlegekabel-100m-duplex-best-gigabit-netzwerkkabel-kupfer','je m')]),
 'Netzwerkdosen':(7.69,'Cat 6a, 2 Anschlüsse',[('KabelScheune',7.69,'https://www.kabelscheune.de/Netzwerkdosen/Netzwerkdose-Cat-6a-LAN-Dose-2-fach-RJ45-geschirmt-Datendose-Aufputz-weiss-1-Stueck.html',''),('Völkner, Telegärtner',18.59,'https://www.voelkner.de/products/667009/Telegaertner-Netzwerkdose-Unterputz-Einsatz-mit-Zentralplatte-CAT-6a-2-Port-Alpinweiss.html','')]),
 'Rauchmelder':(19.99,'Ei Electronics Ei650, 10 Jahre Batterie',[('Obi',19.99,'https://www.netz-trends.de/rauchmelder-ei650-kaufen-dezember-2026/',''),('Geizhals',19.98,'https://geizhals.de/ei-electronics-ei650-a893574.html','')]),
 'Sockelleisten':(3.38,'Prinz weiß, 60 mm, 2,5 m',[('Hornbach',3.38,H+'p/prinz-kernsockelleiste-hartschaum-weiss-60-x-2500-mm/3847122/','je m')]),
 'Bodenfliesen':(24.9,'Ground grau, 60 × 60 cm',[('Hornbach',24.9,H+'p/feinsteinzeug-wand-und-bodenfliese-ground-grau-60-x-60-x-0-9-cm-matt-rektifiziert/10719887/','je m²')]),
 'Wandfliesen Bad und WC':(11.95,'Kristall weiß, 30 × 60 cm',[('Hornbach',11.95,H+'p/steingut-wandfliese-kristall-weiss-glaenzend-made-in-germany-30-x-60-x-0-8-cm/10210682/','je m²')]),
 'Kleber, Fugen, Abdichtung für Fliesen':(10.4,'PCI Flexkleber, dazu 6 € je m² für Fugen und Abdichtung geschätzt',[('Hornbach, 25 kg',21.85,H+'p/pci-fliesenkleber-flexkleber-25-kg/10622221/','je Sack, für rund 5 m²')]),
 'Spachtel, Grundierung, Farbe (2 Anstriche)':(2.2,'Alpinaweiß, dazu 1 € je m² für Spachtel und Grundierung geschätzt',[('Hornbach, 10 l',49.95,H+'p/alpinaweiss-wandfarbe-das-original-spritzfrei-10-l/10218898/','für 85 m²')]),
 'Garagentor 2,50 × 2,20 m':(1065.9,'Hörmann Sektionaltor mit Antrieb, 2,50 × 2,25 m',[('torshop-24.de',1065.9,'https://www.torshop-24.de/hoermann-sektionaltor-m-sicke-2500-x-2250-mm-mit-garagentorantrieb/','')]),
 'Nebentür':(229,'Stahltür 100 × 200 cm mit Zarge',[('Hornbach Österreich',229,'https://www.hornbach.at/p/stahltuer-inkl-eckzarge-und-bodeneinstand-100x200-cm-links/8042883/','deutscher Preis fehlt')]),
 'Terrassendach 7,06 × 4 m':(2550,'Alu anthrazit mit klarem Polycarbonat, Bausatz',[('Dreamgarden, Polycarbonat',2550,'https://www.dreamgarden-shop.de/terrassenueberdachungen/terrassendaecher/dreamgarden-terrassenueberdachung-7-x-4-meter-anthrazit-polycarbonat-klar_124303_19601/','Schneelast für Dirlewang vorher bestätigen lassen'),('Steda, mit Glas',7566.83,'https://steda.at/products/terrassenuberdachung-aluminium-anthrazit-700x400cm-glas','zuletzt für 6.431,81 €'),('Gartenhaus-King, mit Glas',7709,'https://gartenhaus-king.de/produkt/terrassenueberdachung-anthrazit-7x4-m-mit-glasdach/','')]),
 'Schneefang über dem Terrassendach, je 3 m':(61,'Zambelli Gitter 21,20 € mit 4 Stützen zu 9,95 €',[('Hornbach, Gitter 3 m',21.2,H+'p/zambelli-schneefanggitter-zink-3000-mm/205152/',''),('Hornbach, Stütze',9.95,H+'p/zambelli-schneefanggitterstuetze-verzinkt-gerade/205163/','je Stück')]),
 'Sichtschutz neben der Lounge, 180 × 180 cm':(124.99,'Rhombus Lärche, ohne Pfosten',[('OBI',124.99,'https://www.obi.de/p/5213707/sichtschutzzaun-element-rhombus-aus-laerche-natur-180-cm-x-180-cm',''),('Hornbach Österreich',129,'https://www.hornbach.at/p/zaun-hauptelement-rhombus-laerche-180-x-180-cm-natur/6420621/','')]),
 'Außenlampen und Lichterkette':(21,'EDISHINE Up and Down, 2er-Set 26,99 €, dazu 30 € für die Lichterkette geschätzt',[('Kaufland, 2er-Set',26.99,'https://www.kaufland.de/product/540122728/','')]),
 'Heckenpflanzen, 3 je m':(3.99,'Hainbuche, 80 bis 100 cm',[('Kaufland',3.99,'https://www.kaufland.de/t/straeucher-baeume/hainbuchen/~30586/','je Stück'),('eBay, wurzelnackt, 25 Stück 52,40 €',2.1,'https://www.ebay.de/str/pflanzhits','je Stück')]),
 'Bäume, 150 bis 200 cm':(29.99,'zum Beispiel Apfel Braeburn',[('Hornbach',29.99,H+'p/malus-braeburn-apfelbaum-150-200-cm/12402790/','je Stück')]),
 'Hochbeete 200 × 100 cm mit Erde':(249,'Lärche 200 × 100 × 69 cm, dazu 60 € für Erde geschätzt',[('Hornbach Österreich',189,'https://www.hornbach.at/p/hochbeet-holz-laerche-200x100x69-cm-natur-inkl-vlies-schraubensatz/12102107/','deutscher Preis fehlt')]),
 'Trittplatten':(6.95,'Beton, Muschelkalk-Optik, 36 × 48 cm',[('Hornbach',6.95,H+'p/beton-trittplatte-istone-trail-muschelkalk-36-cm-x-48-cm-x-3-cm/12285016/','je Stück')]),
 'Pflaster für Zufahrt und Weg':(24.5,'Rechteckpflaster grau 8 cm, dazu 8,05 € je m² für Splitt und Randsteine geschätzt',[('Hornbach',16.45,H+'p/pflasterstein-rechteckpflaster-grau-20-cm-x-10-cm-x-8-cm/5082576/','je m²')]),
 'Holzterrasse mit Unterbau':(55,'Douglasie mit Unterkonstruktion, dazu 14,89 € je m² für Schrauben und Fundamente geschätzt',[('Hornbach, Dielen',28.86,H+'p/universaldiele-douglasie-3000-x-138-x-26-mm/5966285/','je m²'),('Hornbach, Unterbau',4.5,H+'c/garten/gartenbau-landschaftsbau/terrassenbau/S836/','je m, 2,5 m je m²')]),
})
NUR_VERGLEICH={  # Preis bleibt geschaetzt, Shoppreis passt nicht genau
 'Einbauküche mit Geräten':('Preis geschätzt, gefundene Küche ist kleiner',[('eBay, respekta 310 × 172 cm mit Geräten',2519,'https://www.ebay.de/p/1282294494','kleiner als im Plan')]),
 'Holztreppe, 15 Steigungen mit Geländer':('Preis geschätzt, gefundene Treppe hat eine andere Form',[('Treppen Junge, gewendelt, mit MwSt.',4403,'https://www.treppen-junge.de/leistungen-preise/preisliste/','ohne Geländer')]),
}
FENSTER=('Kunststofffenster, Preis nach Fläche umgerechnet',[('fenster-jetzt.de, 130 × 130 cm, 3-fach',348.3,'https://www.fenster-jetzt.de/288-zweifluegelige-fenster-kunststofffenster','Vergleichsgröße'),('Hornbach, 140 × 135 cm',477,H+'s/Zweifl%C3%BCgelige%20Fenster','Verglasung prüfen')])
PAX=[  # Teil, Anzahl, Preis, Link
 ('PAX Korpus 100 × 58 × 236 cm, dunkelgrau',2,100,I+'pax-korpus-kleiderschrank-dunkelgrau-20458205/'),
 ('PAX Korpus 50 × 58 × 236 cm, dunkelgrau',1,80,I+'pax-korpus-kleiderschrank-dunkelgrau-30458219/'),
 ('MILSBO Vitrine 73 × 42 × 175 cm, 2 Glastüren',1,229,I+'milsbo-vitrine-anthrazit-30396448/'),
 ('KOMPLEMENT Boden 100 × 58 cm',4,15,I+'komplement-boden-dunkelgrau-60509142/'),
 ('KOMPLEMENT Glasboden 50 × 58 cm',7,15,I+'komplement-glaseinlegeboden-dunkelgrau-60509156/'),
 ('KOMPLEMENT Schublade mit Glasfront, 100 cm',3,45,I+'komplement-schublade-mit-glasfrontrahmen-dunkelgrau-50509656/'),
 ('KOMPLEMENT Kleiderstange 100 cm',3,10,I+'komplement-kleiderstange-dunkelgrau-80256940/'),
 ('ÖVERSIDAN Lichtleiste 96 cm mit Sensor',3,17,I+'oeversidan-led-lichtleiste-kleidersch-sensor-dimmbar-dunkelgrau-00589556/'),
 ('ÖVERSIDAN Lichtleiste 46 cm mit Sensor',2,10,I+'oeversidan-led-lichtleiste-kleidersch-sensor-dimmbar-dunkelgrau-30589098/'),
 ('STRIMSÄV Spot für die Vitrine',2,9.99,I+'strimsaev-spot-led-weiss-40568302/'),
 ('TRÅDFRI Treiber 30 W, schaltet das Licht',2,25,I+'tradfri-treiber-fuer-kabellose-steuerung-smart-grau-60342656/'),
 ('FÖRNIMMA Anschlusskabel 3,5 m',2,5.99,I+'foernimma-anschlusskabel-50446881/'),
]
REGAL=round(149+54.99+10*4.99,2)
PAXSUMME=round(sum(n*p for _,n,p,_ in PAX),2)
EINR={
 ('Wohnen','Big Sofa zum Liegen'):(1299,'luma-home Big Sofa, Cord beige-grau, 306 × 134 cm',[('OTTO',1299,'https://www.otto.de/p/luma-home-big-sofa-15173-xxl-couch-b306-t134-h86-cm-liegeflaeche-120x240-cm-mit-federkernpolsterung-viele-kissen-markante-steppungen-cordstoff-beige-grau-S0TAX0AV/','Liegefläche 120 × 240 cm'),('luma-home',1299,'https://luma-home.de/products/15173','Hersteller nennt 1.899 €'),('eBay',1199,'https://www.ebay.de/itm/266773247433','')]),
 ('Wohnen','Große Hocker vor dem Sofa'):(349,'luma-home, passend zum Big Sofa, 120 × 120 cm, 39 cm hoch',[('luma-home',349,'https://luma-home.de/products/15177','je Stück')]),
 ('Wohnen','Beistelltisch'):(12.99,'GLADOM Tabletttisch, schwarz',[('IKEA',12.99,'https://www.ikea.com/de/en/p/gladom-tray-table-black-50411990/','zuletzt für 9,99 €')]),
 ('Wohnen','Wandhalter für den Fernseher'):(29.95,'Schwaiger Motion 3, schwenkbar, bis 75 Zoll',[('Hornbach',29.95,H+'p/schwaiger-tv-wandhalter-32-75-zoll-190-cm-diagonal-motion-3/12064113/','Gewicht des Fernsehers prüfen')]),
 ('Wohnen','TV-Möbel'):(85,'BESTÅ, 180 × 40 cm',[('IKEA, Eiche',85,I+'besta-tv-bank-eicheneff-wlas-60474072/','zuletzt für 70 €'),('IKEA, weiß mit Türen',189,I+'besta-tv-bank-mit-tueren-weiss-lappviken-weiss-s89330691/','zuletzt für 135 €')]),
 ('Wohnen','Fernseher'):(799,'Hisense, 75 Zoll, 4K, 189 cm',[('MediaMarkt, Hisense 75 Zoll',799,'https://www.mediamarkt.de/de/list/hisense-fernseher-75-zoll','Übersicht, Modell dort wählen'),('eBay, Hisense 75A6N',689.99,'https://www.ebay.de/p/12071382010','Vorgänger'),('MediaMarkt Österreich, 75A6N',862.92,'https://www.mediamarkt.at/de/product/_hisense-75-a-6-n-led-tv-flat-75-zoll-19050-cm-uhd-4k-smart-tv-145557157.html','')]),
 ('Essen','Esstisch'):(299,'VOXLÖV Bambus, 180 × 90 cm',[('IKEA',299,'https://www.ikea.com/de/de/cat/esstische-21825/f/massivholz-esstische-f-materials--50788/','')]),
 ('Essen','Stühle'):(39.99,'TEODORES weiß',[('IKEA',39.99,I+'teodores-stuhl-weiss-90350937/','je Stück')]),
 ('Schlafzimmer','Doppelbett mit Lattenrost'):(269,'MALM hoch, weiß, mit 2 Lattenrosten LURÖY',[('IKEA, Bett',219,I+'malm-bettgestell-hoch-weiss-s29931600/',''),('IKEA, Lattenrost 90 × 200',25,I+'luroey-federholzrahmen-90160211/','je Stück')]),
 ('Schlafzimmer','Matratzen'):(149,'ÅBYGDA Schaum, 90 × 200 cm',[('IKEA',149,I+'abygda-schaummatratze-mittelfest-weiss-50481493/',''),('IKEA, VESTERÖY Federkern',179,I+'vesteroey-taschenfederkernmatratze-mittelfest-hellblau-40450500/','zuletzt für 139 €')]),
 ('Ankleide','Kleiderschrank'):(PAXSUMME,'Schwarzer Schrank für zwei mit Vitrine und Licht, 250 cm, Teile siehe Blatt Kleiderschrank',[('IKEA, alle Teile',PAXSUMME,PAX[0][3],'')]),
 ('Ankleide','Niedriges Regal unter der Schräge'):(REGAL,'2 KALLAX schwarzbraun, 189 × 147 × 39 cm, 20 Fächer, mit 10 Boxen DRÖNA',[('IKEA, 147 × 147 cm',149,I+'kallax-regal-schwarzbraun-10275862/','zuletzt für 119 €'),('IKEA, 42 × 147 cm',54.99,I+'kallax-regal-schwarzbraun-40275846/','zuletzt für 44,99 €'),('IKEA, Box DRÖNA',4.99,I+'droena-fach-schwarz-30219281/','je Stück, zuletzt für 2,99 €')]),
 ('Flur mit Arbeitsplatz','Schreibtisch'):(44.99,'LAGKAPTEN / ADILS, 140 × 60 cm',[('IKEA',44.99,'https://www.ikea.com/de/de/cat/schreibtischsysteme-47423/','')]),
 ('Bad','Waschtisch-Unterschrank'):(169,'HAVBÄCK mit Schubladen, 80 × 48 cm',[('IKEA',169,I+'havbaeck-waschbeckenschrank-mit-schubladen-weiss-40535024/',''),('IKEA, ÄNGSJÖN',209,I+'aengsjoen-waschbeckenschrank-mit-schubladen-eichenachbildung-70535089/','')]),
 ('Bad','Spiegelschrank mit Licht'):(89.99,'ENHET, 80 cm, ohne Licht',[('IKEA',89.99,I+'enhet-spiegelschrank-mit-tueren-weiss-80623047/',''),('IKEA, FAXÄLVEN mit Licht',289,I+'faxaelven-spiegelschrank-mit-beleuchtung-braun-eichenachbildung-s69516708/','')]),
 ('Hauswirtschaft, Technik','Waschmaschine'):(319.99,'8 kg',[('Kaufland',319.99,'https://www.kaufland.de/c/waschmaschinen/8-kg/~34101/ref-2991=8/','günstigstes Modell'),('expert, Bauknecht',499,'https://www.expert.de/shop/unsere-produkte/haushalt-kuche/waschen-trocknen-bugeln-nahen/waschmaschinen?kapazitaet-in-kg=8%3A8&s=waschmaschine-8-kg','')]),
 ('Hauswirtschaft, Technik','Wärmepumpentrockner'):(461.53,'Beko DS843F3G0, 8 kg',[('Joybuy, Comfee',267,'https://preis-king.com/comfee-waermepumpentrockner-8kg/','Aktion mit Gutschein'),('MediaMarkt',309,'https://www.mediamarkt.de/de/list/waermepumpentrockner-8-kg','evtl. abgelaufen'),('eBay, Beko',461.53,'https://www.ebay.de/p/7041368781','')]),
}
IC='https://www.ikea.com/de/de/cat/'
SCHLAF=('SÄFFEROT, VILDKORN, ÄNGSLILJA, dazu 10 € für das Laken geschätzt',[('IKEA, Decke',19.99,I+'saefferot-decke-warm-80565716/',''),('IKEA, Kissen',12.99,I+'vildkorn-kissen-niedrig-60460598/',''),('IKEA, Bettwäsche',17.99,I+'aengslilja-bettwaesche-set-2-teilig-dunkelblau-50636621/','')])
ROLLO=('FRIDANS, 140 × 195 cm, verdunkelt',[('IKEA',39.99,I+'fridans-verdunklungsrollo-weiss-70396861/','')])
EINR.update({
 ('Wohnen','Teppich'):(59.99,'VÄXELFEL, 160 × 230 cm',[('IKEA',59.99,I+'vaexelfel-teppich-kurzflor-blau-20638706/','')]),
 ('Wohnen','Vorhänge mit Stange'):(64.98,'MAJGULL 45,99 € und RÄCKA mit Haltern 18,99 €',[('IKEA, 2 Schals',45.99,I+'majgull-2-gardinenschals-verdunk-dunkelgruen-mit-gardinenband-30586033/',''),('IKEA, nur Stange',6.99,I+'raecka-gardinenstange-weiss-40217149/','')]),
 ('Küche','Töpfe, Pfannen, Geschirr, Besteck'):(165,'Töpfe 34,99 €, Pfanne 14,99 €, Geschirr 34,99 €, Besteck 19,99 €, dazu 60 € für Gläser und Messer geschätzt',[('IKEA, Töpfe 6-teilig',34.99,IC+'kochgeschirr-sets-31774/',''),('IKEA, Geschirr 18-teilig',34.99,IC+'essgeschirr-18860/',''),('IKEA, Besteck 24-teilig',19.99,I+'dragon-besteck-24-tlg-edelstahl-90091760/','')]),
 ('Küche','Wasserkocher, Toaster, Kaffeemaschine'):(117.99,'Klarstein, Set aus 3 Geräten',[('Klarstein',117.99,'https://www.klarstein.de/Kuechengeraete/Fruehstueckssets/','')]),
 ('Küche','Mülleimer mit Trennung'):(39.98,'HÅLLBAR mit Auszug, 22 l',[('IKEA',39.98,I+'hallbar-abfalltrennungsloesung-mit-auszug-hellgrau-s09308825/','')]),
 ('Speisekammer','Regal über die ganze Wand'):(26,'2 × HYLLIS, je 60 × 27 × 140 cm',[('IKEA',13,I+'hyllis-regal-drinnen-draussen-00278578/','je Stück')]),
 ('Speisekammer','Körbe und Vorratsdosen'):(35.94,'6 × SAMLA 22 l mit Deckel',[('IKEA',5.99,I+'samla-box-mit-deckel-transparent-s69440822/','je Stück')]),
 ('Gäste-WC','Papierhalter, Bürste, Handtuchhaken'):(14.98,'ENUDDEN, dazu 5 € für Haken geschätzt',[('IKEA, Papierhalter',2.99,IC+'badzubehoer-10555/',''),('IKEA, Bürste',6.99,IC+'badzubehoer-10555/','')]),
 ('Diele','Garderobenschrank'):(310,'PLATSA, 120 × 42 × 191 cm',[('IKEA',310,I+'platsa-kleiderschrank-mit-6-tueren-weiss-fonnes-weiss-s49387991/','')]),
 ('Diele','Schuhschrank, schmal'):(35,'TRONES, 2 Stück',[('IKEA',35,I+'trones-aufbewahrung-weiss-00397307/','')]),
 ('Diele','Spiegel'):(29.99,'NISSEDAL schwarz, 40 × 150 cm',[('IKEA',29.99,I+'nissedal-spiegel-schwarz-30320321/','')]),
 ('Diele','Fußmatte'):(8.99,'TRAMPA, 60 × 90 cm',[('IKEA',8.99,I+'trampa-fussmatte-natur-20052187/','')]),
 ('Schlafzimmer','Decken, Kissen, Bettwäsche'):(60.97,*SCHLAF),
 ('Schlafzimmer','Nachttische'):(14,'KNARREVIK schwarz',[('IKEA',14,I+'knarrevik-ablagetisch-schwarz-20569977/','')]),
 ('Schlafzimmer','Rollo oder Vorhang'):(39.99,*ROLLO),
 ('Ankleide','Spiegel, groß'):(49.99,'NISSEDAL schwarz, 65 × 150 cm',[('IKEA',49.99,I+'nissedal-spiegel-schwarz-70320319/','')]),
 ('Schlafzimmer','Fernseher'):(315.88,'Hisense 43A6S, 43 Zoll, 4K',[('MediaMarkt',315.88,'https://www.mediamarkt.de/de/product/_hisense-43a6s-2026-uhd-smart-tv-flat-43-zoll-108-cm-uhd-4k-smart-tv-176032675.html',''),('billiger.de Preisvergleich',225.99,'https://www.billiger.de/products/5642408420-hisense-43a6s-43-uhd-4k-smart-tv','derzeit besonders günstig')]),
 ('Schlafzimmer','Wandhalter für den Fernseher'):(29.95,'Schwaiger Motion 3, schwenkbar, 32 bis 75 Zoll',[('Hornbach',29.95,H+'p/schwaiger-tv-wandhalter-32-75-zoll-190-cm-diagonal-motion-3/12064113/','')]),
 ('Bastelzimmer','Werkbank'):(75,'Massivholz, 159 × 58 × 85 cm',[('Hornbach',75,H+'p/werkbank-massivholz-159-cm-200-kg/10211618/','')]),
 ('Bastelzimmer','Regal für Werkzeug und Material'):(26,'2 × HYLLIS, je 60 × 27 × 140 cm',[('IKEA',13,I+'hyllis-regal-drinnen-draussen-00278578/','je Stück')]),
 ('Bastelzimmer','Stuhl'):(39.99,'TEODORES weiß',[('IKEA',39.99,I+'teodores-stuhl-weiss-90350937/','')]),
 ('Bad','Handtücher, Badematte, Halter'):(47,'4 × VÅGSJÖN, Matte ALSTERN, dazu 15 € für Halter geschätzt',[('IKEA, Badetuch',5.99,I+'vagsjoen-badetuch-dunkelgrau-20609134/','je Stück'),('IKEA, Matte',7.99,IC+'badzubehoer-10555/','')]),
 ('Bad','Sichtschutz am Fenster'):(13.95,'d-c-fix Milchglasfolie, 90 × 150 cm',[('Hornbach',13.95,H+'p/d-c-fix-glasdekorfolie-statisch-haftend-milky-90x150-cm/8878222/','')]),
 ('Flur mit Arbeitsplatz','Bürostuhl'):(79.99,'KULLABERG schwarz',[('IKEA',79.99,I+'kullaberg-drehstuhl-schwarz-90325518/','')]),
 ('Flur mit Arbeitsplatz','Regal'):(20,'2 × HYLLIS, je 60 × 27 × 74 cm',[('IKEA',10,I+'hyllis-regal-drinnen-draussen-00278578/','je Stück, Größe wählen')]),
 ('Hauswirtschaft, Technik','Arbeitsplatte über den Geräten und Wäschekorb'):(49.99,'LAGKAPTEN Tischplatte 140 × 60 cm zum Zusägen, dazu 10 € für den Korb geschätzt',[('IKEA Österreich',39.99,'https://www.ikea.com/at/en/p/lagkapten-table-top-white-40460815/','')]),
 ('Dachfenster','Verdunkelung innen'):(95.71,'Velux DKL MK06',[('testbericht.de Preisvergleich',95.71,'https://www.testbericht.de/produkte/velux-verdunkelungsrollo-manuell-dkl-mk06','')]),
 ('Terrasse und Garage','Gartentisch mit 6 Stühlen'):(642.94,'NÄMMARÖ, 200 × 75 cm, mit Kissen',[('IKEA',642.94,'https://www.ikea.com/de/en/p/naemmaroe-table-6-reclining-chairs-outdoor-light-brown-stained-kuddarna-light-grey-beige-s69575302','')]),
 ('Terrasse und Garage','Außenküche mit Gasgrill'):(1000,'GRILLSKÄR mit Gasgrill und Seitenbrenner, Edelstahl, 292 × 61 cm',[('IKEA',1000,'https://www.ikea.com/de/en/p/grillskaer-outdoor-kitchen-gas-barbecue-side-burner-stainless-steel-s89496889/',''),('IKEA Österreich',945,'https://www.ikea.com/at/en/p/grillskaer-outdoor-kitchen-gas-barbecue-side-burner-stainless-steel-s89496889/',''),('Hornbach, nur Grill Tenneker Carbon',499,H+'p/gasgrill-tenneker-carbon-tg-4-u-mit-4-brenner-powerzone-gusseiserner-grillrost-seitenablage-mit-gn-behaelter-platform-system/10734543/','ohne Küche')]),
 ('Terrasse und Garage','Lounge-Ecke mit Tisch'):(629.95,'Destiny Santa Ponsa de Luxe mit Tisch 140 × 80 cm',[('Kaufland',629.95,'https://www.kaufland.de/product/353939326/','zuletzt für 549,95 €, Maße prüfen')]),
 ('Terrasse und Garage','Feuerschale'):(64.99,'Buschbeck, 80 cm',[('OBI',64.99,'https://www.obi.de/p/2949964/buschbeck-feuerschale-80-cm-eisengrau','mit heyOBI 59,99 €')]),
 ('Terrasse und Garage','Gartenbank'):(179.95,'Tessin, Kiefer, 150 cm',[('Hornbach',179.95,H+'s/gartenbank','')]),
 ('Terrasse und Garage','Garagenregal'):(22.99,'Schwerlastregal, 180 × 90 × 40 cm',[('toom',22.99,'https://toom.de/p/schwerlastregal-180-x-90-x-40-cm-5-boeden-a-175-kg/7450706','')]),
 ('Fürs ganze Haus','Staubsauger, Putzsachen, Wäscheständer'):(134,'Bosch BGS05A220 und MULIG, dazu 30 € für Putzsachen geschätzt',[('expert, Staubsauger',78.99,'https://www.expert.de/shop/unsere-produkte/haushalt-kuche/staubsauger/bodenstaubsauger',''),('IKEA, Wäscheständer',24.99,IC+'trockengestelle-20602/','')]),
})
def herkunft(text,offers):
    """Shop = ganzer Preis aus einem Shop, teils = Shoppreis plus Schaetzung, geschätzt = keiner gefunden"""
    if not offers or text.startswith('Preis geschätzt'): return 'geschätzt'
    return 'teils' if 'geschätzt' in text or 'umgerechnet' in text else 'Shop'
def material(R):
    n=0
    for r in R:
        v=MATERIAL.get(r[1]); r.append([])
        if v: r[4]=v[0]; r[7]=v[1]; r[8]=v[2]; n+=1
        elif r[1].startswith('Fenster '): r[7],r[8]=FENSTER
        elif r[1] in NUR_VERGLEICH: r[7],r[8]=NUR_VERGLEICH[r[1]]
    assert n==len(MATERIAL),(n,len(MATERIAL),set(MATERIAL)-{r[1] for r in R})
    for r in R: r.append(herkunft(r[7],r[8]) if r[4] else 'Angebot')
    return R
def einr(L):
    A=[]; n=0
    for e in L:
        e=list(e)+[[]]; v=EINR.get((e[0],e[1]))
        if v: e[4]=v[0]; e[5]=max(e[5],v[0]); e[2]=v[1]; e[7]=v[2]; n+=1
        e.append(herkunft(e[2],e[7])); A.append(e)
    assert n==len(EINR),n
    return A
