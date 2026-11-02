"""Apply consistent editorial styling to Pandoc-generated Word deliverables.
Requires python-docx; no application runtime dependency.
"""
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

for path in Path('docs').glob('RentWheels_*.docx'):
    doc = Document(path)
    section = doc.sections[0]
    section.top_margin = section.bottom_margin = Inches(.75)
    section.left_margin = section.right_margin = Inches(.8)
    normal = doc.styles['Normal']
    normal.font.name = 'Calibri'
    normal.font.size = Pt(10)
    normal.paragraph_format.space_after = Pt(7)
    for name in ['Heading 1', 'Heading 2', 'Heading 3']:
        style = next(style for style in doc.styles if style.name == name)
        style.font.name = 'Calibri'
        style.font.color.rgb = RGBColor.from_string('665226')
        style.paragraph_format.keep_with_next = True
    doc.paragraphs[0].style = doc.styles['Title']
    doc.paragraphs[0].runs[0].font.color.rgb = RGBColor.from_string('665226')
    header = section.header.paragraphs[0]
    header.text = 'RENTWHEELS  /  ENGINEERED FOR THE JOURNEY'
    header.runs[0].font.size = Pt(8)
    header.runs[0].font.color.rgb = RGBColor.from_string('8C7846')
    footer = section.footer.paragraphs[0]
    footer.text = 'RentWheels · November 2026                                         '
    field = OxmlElement('w:fldSimple')
    field.set(qn('w:instr'), 'PAGE')
    footer._p.append(field)
    for table in doc.tables:
        table.style = next(style for style in doc.styles if style.name == 'Table')
        for cell in table.rows[0].cells:
            shading = OxmlElement('w:shd')
            shading.set(qn('w:fill'), 'ECE5D3')
            cell._tc.get_or_add_tcPr().append(shading)
            for p in cell.paragraphs:
                for r in p.runs:
                    r.bold = True
        for row in table.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    for r in p.runs:
                        r.font.size = Pt(9)
    doc.core_properties.author = 'Haider Ali'
    doc.core_properties.subject = 'RentWheels Car Rental & Management System'
    doc.save(path)
    print(f'Created {path}')
