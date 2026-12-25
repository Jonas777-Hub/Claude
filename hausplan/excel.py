"""Schreibt materialliste.xlsx mit Formeln."""
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
EUR='#,##0 "€";[Red]-#,##0 "€";"–"'; EUR2='#,##0.00 "€";-#,##0.00 "€";"–"'
A=lambda **k:Font(name='Arial',size=k.pop('size',10),**k); KOPF=PatternFill('solid',fgColor='24323D'); GELB=PatternFill('solid',fgColor='FFF7C2'); GRAU=PatternFill('solid',fgColor='E9EEF1'); L=Border(bottom=Side(style='thin',color='D0D7DC'))
def kopf(w,z,t):
    for i,x in enumerate(t,1):
        c=w.cell(z,i,x); c.font=A(bold=True,color='FFFFFF'); c.fill=KOPF; c.alignment=Alignment(wrap_text=True,vertical='center',horizontal='left' if i<3 else 'center')
    w.row_dimensions[z].height=48
def schreiben(R,budget):
    wb=Workbook(); u=wb.active; u.title='Übersicht'; w=wb.create_sheet('Einkaufsliste'); n=wb.create_sheet('Hinweise')
    w['A1']='Einkaufsliste mit Kosten'; w['A1'].font=A(bold=True,size=16)
    w['A2']='Gelbe Felder kannst du ändern, alles andere rechnet sich selbst. Bei „Selbst?“ auf Ja stellen, dann zählt nur das Material.'; w['A2'].font=A(color='555555')
    kopf(w,4,['Gewerk','Was','Menge','Einheit','Material je Einheit','Material gesamt','Handwerker je Einheit','Selbst?','Handwerker gesamt','Zusammen','Echter Preis (Angebot, Rechnung)','Gekauft?','Hinweis'])
    z0=5
    for z,(g,p,m,e,a,b,s,t) in enumerate(R,z0):
        for i,v in enumerate([g,p,m,e,a,f'=C{z}*E{z}',b,'Ja' if s else 'Nein',f'=IF(H{z}="Ja",0,C{z}*G{z})',f'=F{z}+I{z}',None,'Nein',t or None],1):
            c=w.cell(z,i,v); c.font=A(color='0000FF') if i in(3,5,7) else A(bold=i==10); c.border=L; c.alignment=Alignment(vertical='center',wrap_text=i in(2,13),horizontal='center' if i in(4,8,12) else None)
            if i in(3,5,7,8,11,12): c.fill=GELB
            if i in(5,7): c.number_format=EUR2
            if i in(6,9,10,11): c.number_format=EUR
            if i==3: c.number_format='#,##0.0' if isinstance(v,float) and v%1 else '#,##0'
    z1=z0+len(R)-1; s=z1+1; w.cell(s,1,'Summe')
    for i in(6,9,10,11): w.cell(s,i,f'=SUM({chr(64+i)}{z0}:{chr(64+i)}{z1})').number_format=EUR
    for i in range(1,14): w.cell(s,i).font=A(bold=True,size=11); w.cell(s,i).fill=GRAU
    d=DataValidation(type='list',formula1='"Ja,Nein"',allow_blank=False); w.add_data_validation(d); d.add(f'H{z0}:H{z1}'); d.add(f'L{z0}:L{z1}')
    w.conditional_formatting.add(f'A{z0}:B{z1}',FormulaRule(formula=[f'$L{z0}="Ja"'],font=Font(strike=True,color='888888')))
    for k,b in zip('ABCDEFGHIJKLM',[25,46,9,10,12,13,13,9,13,13,17,11,48]): w.column_dimensions[k].width=b
    w.freeze_panes='C5'; w.auto_filter.ref=f'A4:M{z1}'; w.page_setup.orientation='landscape'; w.page_setup.paperSize=9; w.page_setup.fitToWidth=1; w.page_setup.fitToHeight=0; w.sheet_properties.pageSetUpPr.fitToPage=True; w.print_title_rows='4:4'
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
    for k,b in zip('ABCDEF',[42,15,15,15,10,20]): u.column_dimensions[k].width=b
    u.page_setup.fitToWidth=1; u.page_setup.fitToHeight=1; u.sheet_properties.pageSetUpPr.fitToPage=True
    T=['Woher die Zahlen kommen','Mengen: aus dem Hausplan berechnet (Wände, Decke, Dach, Fenster, Räume), Verschnitt ist eingerechnet.','Geschätzte Mengen: Kabel, Dosen, Schalter, Lampen, Rohre, Stahl, Holz für den Dachstuhl und Erdabfuhr. Sie hängen von Elektroplan, Statik und Boden ab.',
     'Preise: Richtwerte mit MwSt. Im Internet abgeglichen sind nur Beton, Bodenplatte, Porenbeton, Dach, Fenster, Wärmepumpe, Fußbodenheizung und Elektrik. Der Rest ist Erfahrungsschätzung.',
     'Nicht enthalten: Rollläden, Photovoltaik, Wallbox, Möbel, Zaun, Bauleitung, Zinsen während der Bauzeit, Miete bis zum Einzug, Fels oder Grundwasser im Boden.',
     'Vergleich: Fertighaus.de nennt 2.500 bis 3.000 € je m² schlüsselfertig, die LBS für 2025 rund 2.500 € je m². Die Liste liegt etwas darunter, weil jedes Gewerk einzeln vergeben wird.',
     'Vor dem Kauf: Beton, Stahl, Steine, Dachstuhl und Fenster erst nach Statik und Werkplan bestellen.','',
     'Quellen','https://rechner-portal.de/bau-handwerk/beton-mauerwerk/bodenplatte-kosten-rechner','https://hausjournal.net/bodenplatte-kosten-pro-quadratmeter','https://www.hornbach.de/p/porenbeton-planstein-pp2-0-35-600-mm-x-240-mm-x-249-mm-pal-36-st/12270629/','https://www.fertighaus.de/ratgeber/hausbau/dachstuhl-kosten-und-preise/','https://reduco.ai/blog/heizung/waermepumpe-neubau-kosten','https://www.co2online.de/modernisieren-und-bauen/heizung/fussbodenheizung/fussbodenheizung-kosten/','https://www.aroundhome.de/fenster/kosten/','https://hausjournal.net/elektroinstallation-kosten','https://www.fertighaus.de/ratgeber/news/kleine-haeuser-quadratmeterpreis-2026/']
    for i,t in enumerate(T,1): c=n.cell(i,1,t); c.font=A(bold=t in('Woher die Zahlen kommen','Quellen'),size=12 if t in('Woher die Zahlen kommen','Quellen') else 10); c.alignment=Alignment(wrap_text=True,vertical='top')
    n.column_dimensions['A'].width=110; wb.save('materialliste.xlsx')
