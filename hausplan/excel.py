"""Schreibt materialliste.xlsx mit Formeln."""
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
EUR='#,##0 "€";[Red]-#,##0 "€";"–"'; EUR2='#,##0.00 "€";-#,##0.00 "€";"–"'
A=lambda **k:Font(name='Arial',size=k.pop('size',10),**k); KOPF=PatternFill('solid',fgColor='24323D'); GELB=PatternFill('solid',fgColor='FFF7C2'); GRAU=PatternFill('solid',fgColor='E9EEF1'); L=Border(bottom=Side(style='thin',color='D0D7DC'))
TXT={'Shop':'Shoppreis','teils':'Shoppreis + Schätzung','geschätzt':'geschätzt','Angebot':'Angebot nötig'}
def kopf(w,z,t):
    for i,x in enumerate(t,1):
        c=w.cell(z,i,x); c.font=A(bold=True,color='FFFFFF'); c.fill=KOPF; c.alignment=Alignment(wrap_text=True,vertical='center',horizontal='left' if i<3 else 'center')
    w.row_dimensions[z].height=48
def schreiben(R,budget,M):
    wb=Workbook(); u=wb.active; u.title='Übersicht'; w=wb.create_sheet('Einkaufsliste'); mb=wb.create_sheet('Einrichtung'); pv=wb.create_sheet('Preisvergleich'); ks=wb.create_sheet('Kleiderschrank'); spb=wb.create_sheet('Später'); n=wb.create_sheet('Hinweise')
    w['A1']='Einkaufsliste mit Kosten'; w['A1'].font=A(bold=True,size=16)
    w['A2']='Gelbe Felder kannst du ändern, alles andere rechnet sich selbst. Bei „Selbst?“ auf Ja stellen, dann zählt nur das Material.'; w['A2'].font=A(color='555555')
    kopf(w,4,['Gewerk','Was','Menge','Einheit','Material je Einheit','Material gesamt','Handwerker je Einheit','Selbst?','Handwerker gesamt','Zusammen','Echter Preis (Angebot, Rechnung)','Gekauft?','Hinweis','Materialpreis ist'])
    z0=5
    for z,(g,p,m,e,a,b,s,t,_,hk) in enumerate(R,z0):
        for i,v in enumerate([g,p,m,e,a,f'=C{z}*E{z}',b,'Ja' if s else 'Nein',f'=IF(H{z}="Ja",0,C{z}*G{z})',f'=F{z}+I{z}',None,'Nein',t or None,TXT[hk]],1):
            c=w.cell(z,i,v); c.font=A(color='0000FF') if i in(3,5,7) else A(bold=i==10); c.border=L; c.alignment=Alignment(vertical='center',wrap_text=i in(2,13),horizontal='center' if i in(4,8,12) else None)
            if i in(3,5,7,8,11,12): c.fill=GELB
            if i in(5,7): c.number_format=EUR2
            if i in(6,9,10,11): c.number_format=EUR
            if i==3: c.number_format='#,##0.0' if isinstance(v,float) and v%1 else '#,##0'
    z1=z0+len(R)-1; s=z1+1; w.cell(s,1,'Summe')
    for i in(6,9,10,11): w.cell(s,i,f'=SUM({chr(64+i)}{z0}:{chr(64+i)}{z1})').number_format=EUR
    for i in range(1,15): w.cell(s,i).font=A(bold=True,size=11); w.cell(s,i).fill=GRAU
    d=DataValidation(type='list',formula1='"Ja,Nein"',allow_blank=False); w.add_data_validation(d); d.add(f'H{z0}:H{z1}'); d.add(f'L{z0}:L{z1}')
    w.conditional_formatting.add(f'A{z0}:B{z1}',FormulaRule(formula=[f'$L{z0}="Ja"'],font=Font(strike=True,color='888888')))
    for k,b in zip('ABCDEFGHIJKLMN',[25,46,9,10,12,13,13,9,13,13,17,11,48,20]): w.column_dimensions[k].width=b
    w.freeze_panes='C5'; w.auto_filter.ref=f'A4:N{z1}'; w.page_setup.orientation='landscape'; w.page_setup.paperSize=9; w.page_setup.fitToWidth=1; w.page_setup.fitToHeight=0; w.sheet_properties.pageSetUpPr.fitToPage=True; w.print_title_rows='4:4'
    u['A1']='Hauskosten im Überblick'; u['A1'].font=A(bold=True,size=16); u['A2']='Alle Preise mit MwSt., Richtwerte und keine Angebote.'; u['A2'].font=A(color='555555')
    kopf(u,4,['Gewerk','Material','Handwerker','Zusammen','Anteil','Durch Eigenleistung gespart']); G=list(dict.fromkeys(r[0] for r in R)); e=4+len(G); q=lambda k:f"Einkaufsliste!${k}${z0}:${k}${z1}"
    for z,g in enumerate(G,5):
        v=[g,f'=SUMIFS({q("F")},{q("A")},A{z})',f'=SUMIFS({q("I")},{q("A")},A{z})',f'=B{z}+C{z}',f'=IF($D${e+1}=0,0,D{z}/$D${e+1})',f'=SUMPRODUCT(({q("A")}=A{z})*({q("H")}="Ja")*{q("C")}*{q("G")})']
        for i,x in enumerate(v,1): c=u.cell(z,i,x); c.font=A(color='008000') if i in(2,3,6) else A(); c.border=L; c.number_format='0.0%' if i==5 else EUR
    for i in range(1,7):
        c=u.cell(e+1,i,'Summe' if i==1 else f'=SUM({chr(64+i)}5:{chr(64+i)}{e})'); c.font=A(bold=True,size=11); c.fill=GRAU; c.number_format='0.0%' if i==5 else EUR
    for z,t,v in((e+3,'Dein Budget',budget),(e+4,'Bleibt als Reserve',f'=D{e+3}-D{e+1}'),(e+5,'Reserve in % der Baukosten ohne Bauplatz',f'=D{e+4}/(D{e+1}-SUMIFS(D5:D{e},A5:A{e},"Bauplatz"))')):
        u.cell(z,1,t).font=A(bold=True); c=u.cell(z,4,v); c.font=A(bold=True,color='0000FF' if z==e+3 else '000000'); c.number_format='0.0%' if z==e+5 else EUR
    u.cell(e+3,4).fill=GELB
    ez=e+7
    for z,t,v in((ez,'Einrichtung (eigenes Blatt, nicht im Hauspreis)',f'=Einrichtung!H{7+len(M)}'),(ez+1,'Reserve, wenn die Einrichtung daraus bezahlt wird',f'=D{e+4}-D{ez}')):
        u.cell(z,1,t).font=A(bold=True); c=u.cell(z,4,v); c.font=A(bold=True,color='008000' if z==ez else '000000'); c.number_format=EUR
    mb['A1']='Einrichtung Raum für Raum'; mb['A1'].font=A(bold=True,size=16)
    mb['A2']='Oben rechts die Preisstufe wählen. Was du schon hast, bei „Schon da?“ auf Ja stellen, dann kostet es 0 €.'; mb['A2'].font=A(color='555555')
    mb['F3']='Preisstufe:'; mb['F3'].font=A(bold=True); mb['F3'].alignment=Alignment(horizontal='right'); mb['G3']='günstig'; mb['G3'].font=A(bold=True,color='0000FF'); mb['G3'].fill=GELB
    mb['H3']='günstig oder mittel'; mb['H3'].font=A(color='555555'); dv=DataValidation(type='list',formula1='"günstig,mittel"'); mb.add_data_validation(dv); dv.add('G3')
    kopf(mb,5,['Raum','Was','Größe, passend zum Plan','Anzahl','Preis günstig','Preis mittel','Schon da?','Kosten','Zum Einzug nötig?','Gekauft?','Preis günstig ist']); a0=6; a1=5+len(M)
    for z,(g,p,gr,nn,x,y,q_,_,hk) in enumerate(M,a0):
        for i,v in enumerate([g,p,gr or None,nn,x,y,'Nein',f'=IF(G{z}="Ja",0,D{z}*IF($G$3="mittel",F{z},E{z}))','Ja' if q_ else 'Nein','Nein',TXT[hk]],1):
            c=mb.cell(z,i,v); c.font=A(color='0000FF') if i in(4,5,6) else A(bold=i==8); c.border=L; c.alignment=Alignment(vertical='center',wrap_text=i in(2,3),horizontal='center' if i in(4,7,9,10) else None)
            if i in(4,5,6,7,9,10): c.fill=GELB
            if i in(5,6,8): c.number_format=EUR
    for z,t,v in((a1+2,'Summe',f'=SUM(H{a0}:H{a1})'),(a1+3,'davon zum Einzug nötig',f'=SUMIFS(H{a0}:H{a1},I{a0}:I{a1},"Ja")')):
        for i in range(1,12): mb.cell(z,i).fill=GRAU
        mb.cell(z,1,t).font=A(bold=True,size=11); c=mb.cell(z,8,v); c.font=A(bold=True,size=11); c.number_format=EUR
    dj=DataValidation(type='list',formula1='"Ja,Nein"'); mb.add_data_validation(dj)
    for k in 'GIJ': dj.add(f'{k}{a0}:{k}{a1}')
    mb.conditional_formatting.add(f'A{a0}:C{a1}',FormulaRule(formula=[f'$J{a0}="Ja"'],font=Font(strike=True,color='888888')))
    for k,b in zip('ABCDEFGHIJK',[24,40,46,9,12,12,11,13,12,11,20]): mb.column_dimensions[k].width=b
    mb.freeze_panes='C6'; mb.auto_filter.ref=f'A5:K{a1}'; mb.page_setup.orientation='landscape'; mb.page_setup.paperSize=9; mb.page_setup.fitToWidth=1; mb.page_setup.fitToHeight=0; mb.sheet_properties.pageSetUpPr.fitToPage=True; mb.print_title_rows='5:5'
    for k,b in zip('ABCDEF',[48,15,15,15,10,20]): u.column_dimensions[k].width=b
    u.page_setup.fitToWidth=1; u.page_setup.fitToHeight=1; u.sheet_properties.pageSetUpPr.fitToPage=True
    ks['A1']='Kleiderschrank in der Ankleide'; ks['A1'].font=A(bold=True,size=16); ks['A2']='Links 250 cm für sie, rechts 259 cm für ihn unter der Schräge. Preise vom 25. und 26.12.2026 mit Licht, ohne Kisten, Deko und Lieferung. Spots und Treiber vor dem Kauf bei IKEA auf Zusammenpassen prüfen.'; ks['A2'].font=A(color='555555')
    import vergleich,schrank; kopf(ks,4,['Teil','Anzahl','Preis je Stück','Zusammen','Link','Artikelnummer'])
    z=3
    for titel,teile in (('Gewählt: links ihr Schrank, rechts seiner, 4,8 m Kleiderstange, Regal und Spiegel sind drin',vergleich.PAX2),('Zum Vergleich, zählt nicht mit: der alte Vorschlag, 3 m Kleiderstange',vergleich.PAX)):
     if z>3: z+=3; kopf(ks,z,['Teil','Anzahl','Preis je Stück','Zusammen','Link','Artikelnummer'])
     else: z=4
     ks.cell(z-1,1,titel).font=A(bold=True); a=z+1
     for z,(t,k,p,l) in enumerate(teile,a):
         for sp,v in enumerate([t,k,p,f'=B{z}*C{z}',l,schrank.artikel(l)],1):
            c=ks.cell(z,sp,v); c.border=L; c.font=A(color='0563C1' if sp==5 else '000000',underline='single' if sp==5 else None)
            if sp in(3,4): c.number_format=EUR2
         c.hyperlink=l or None
     z+=1; ks.cell(z,1,'Summe').font=A(bold=True); c=ks.cell(z,4,f'=SUM(D{a}:D{z-1})'); c.font=A(bold=True); c.number_format=EUR2
    for k,b in zip('ABCDEF',[62,10,16,14,80,16]): ks.column_dimensions[k].width=b
    import spaeter
    spb['A1']='(Ideen für später)'; spb['A1'].font=A(bold=True,size=16); spb['A2']='Steht alles in Klammern: im Plan eingezeichnet, aber nicht im Hauspreis und nicht von der Reserve abgezogen.'; spb['A2'].font=A(color='555555')
    kopf(spb,4,['Idee','Was','Kosten zusammen','Produkt','Shop oder Quelle','Preis dort','Hinweis','Link']); z=5; G=[]
    for g_,p,v,pr,o in spaeter.LISTE:
        if g_ not in G: G.append(g_)
        for i,(sh,q1,l,t) in enumerate(o or [(None,)*4]):
            for k,x in enumerate([g_ if i==0 else None,p if i==0 else None,v if i==0 else None,pr if i==0 else None,sh,q1,t or None,l],1):
                c=spb.cell(z,k,x); c.border=L; c.font=A(bold=k==1,color='0563C1' if k==8 else '000000',underline='single' if k==8 and l else None); c.alignment=Alignment(vertical='top',wrap_text=k in(2,4,7))
                if k in(3,6): c.number_format=EUR
                if k==8 and l: c.hyperlink=l
            z+=1
    e1=z-1; z+=1
    for g_ in G:
        spb.cell(z,1,f'({g_})').font=A(bold=True); c=spb.cell(z,3,f'=SUMIFS(C5:C{e1},A5:A{e1},"{g_}")'); c.number_format='"("#,##0 "€)"'; c.font=A(bold=True); z+=1
    for k,b in zip('ABCDEFGH',[24,44,16,44,28,12,34,80]): spb.column_dimensions[k].width=b
    pv['A1']='Preisvergleich'; pv['A1'].font=A(bold=True,size=16); pv['A2']='Gefunden am 25. und 26.12.2026 über die Websuche, mit MwSt., meist ohne Versand. Posten, die hier fehlen, sind geschätzt. Angezeigt wird der Shoppreis, gerechnet wird mit der Spalte daneben. Vor dem Kauf Link öffnen und Preis prüfen.'; pv['A2'].font=A(color='555555')
    kopf(pv,4,['Posten','Produkt','Shop','Preis im Shop','Hinweis','In der Liste gerechnet mit','Link']); z=5; schon=set()
    for ps,pr,re_,o in [(r[1],r[7],r[4],r[8]) for r in R if r[8]]+[(f'{r[0]}: {r[1]}',r[2],r[4],r[7]) for r in M if r[7]]:
        if ps.startswith('Fenster '):
            if 'F' in schon: continue
            schon.add('F'); ps='Fenster'; re_='je nach Größe'
        for i,(sh,p,l,t) in enumerate(o):
            for k,v in enumerate([ps if i==0 else None,pr if i==0 else None,sh,p,t or None,re_ if i==0 else None,l],1):
                c=pv.cell(z,k,v); c.font=A(bold=k==1,color='0563C1' if k==7 else '000000',underline='single' if k==7 else None); c.border=L; c.alignment=Alignment(vertical='top',wrap_text=k in(1,2,3))
                if k in(4,6): c.number_format=EUR2
                if k==7: c.hyperlink=l
            z+=1
    for k,b in zip('ABCDEFG',[40,40,32,14,24,16,80]): pv.column_dimensions[k].width=b
    pv.freeze_panes='A5'
    T=['Woher die Zahlen kommen','Mengen: aus dem Hausplan berechnet (Wände, Decke, Dach, Fenster, Räume), Verschnitt ist eingerechnet.','Geschätzte Mengen: Kabel, Dosen, Schalter, Lampen, Rohre, Stahl, Holz für den Dachstuhl und Erdabfuhr. Sie hängen von Elektroplan, Statik und Boden ab.',
     'Preise: Die letzte Spalte sagt, ob der Materialpreis aus einem Shop kommt oder geschätzt ist. Shoppreise mit Link stehen im Blatt Preisvergleich. Handwerkerpreise sind alle geschätzt, dafür braucht es Angebote.',
     'Nicht enthalten: Rollläden, Photovoltaik, Wallbox, Möbel (siehe Blatt Einrichtung), Zaun, Bauleitung, Zinsen während der Bauzeit, Miete bis zum Einzug, Fels oder Grundwasser im Boden.',
     'Vergleich: Fertighaus.de nennt 2.500 bis 3.000 € je m² schlüsselfertig, die LBS für 2025 rund 2.500 € je m². Die Liste liegt etwas darunter, weil jedes Gewerk einzeln vergeben wird.',
     'Einrichtung: Die Spalte Preis günstig nutzt Shoppreise aus dem Blatt Preisvergleich, soweit vorhanden. Preis mittel ist geschätzt. Größen passen zum Plan, vor dem Kauf im fertigen Raum nachmessen.',
     'Vor dem Kauf: Beton, Stahl, Steine, Dachstuhl und Fenster erst nach Statik und Werkplan bestellen.','',
     'Quellen','https://rechner-portal.de/bau-handwerk/beton-mauerwerk/bodenplatte-kosten-rechner','https://hausjournal.net/bodenplatte-kosten-pro-quadratmeter','https://www.hornbach.de/p/porenbeton-planstein-pp2-0-35-600-mm-x-240-mm-x-249-mm-pal-36-st/12270629/','https://www.fertighaus.de/ratgeber/hausbau/dachstuhl-kosten-und-preise/','https://reduco.ai/blog/heizung/waermepumpe-neubau-kosten','https://www.co2online.de/modernisieren-und-bauen/heizung/fussbodenheizung/fussbodenheizung-kosten/','https://www.aroundhome.de/fenster/kosten/','https://hausjournal.net/elektroinstallation-kosten','https://www.fertighaus.de/ratgeber/news/kleine-haeuser-quadratmeterpreis-2026/']
    for i,t in enumerate(T,1): c=n.cell(i,1,t); c.font=A(bold=t in('Woher die Zahlen kommen','Quellen'),size=12 if t in('Woher die Zahlen kommen','Quellen') else 10); c.alignment=Alignment(wrap_text=True,vertical='top')
    n.column_dimensions['A'].width=110; wb.save('materialliste.xlsx')
