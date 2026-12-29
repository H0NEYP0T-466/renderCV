"""Test a locally served build: CHROMIUM_PATH=... python tests/pdf-smoke.py URL [output-dir].
Requires Python Playwright and PyMuPDF. Test data is entirely fictional.
"""
import json
import os
from pathlib import Path
import sys
import fitz
from playwright.sync_api import sync_playwright

url = sys.argv[1]
out = Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp/rendercv-smoke')
out.mkdir(parents=True, exist_ok=True)
sections = [{'id': k, 'label': k.capitalize(), 'enabled': True, 'order': i} for i, k in enumerate(
    ['summary', 'experience', 'education', 'awards', 'projects', 'skills'])]
data = {
    'header': {'name': 'Alex Example', 'title': 'Software Engineer', 'email': 'alex@example.com',
               'phone': '+1 555 0100', 'location': 'Example City', 'linkedin': 'https://linkedin.com/in/example',
               'github': 'https://github.com/example', 'website': '', 'availability': []},
    'summary': '',
    'experience': [{'id': 'exp', 'company': 'Example Studio', 'role': 'Software Intern', 'location': 'Remote',
                    'startDate': "Jan '24", 'endDate': "Jun '25", 'description': 'Worked with a small product team.',
                    'bullets': ['Built **accessible interfaces** with a reusable component library.', 'Tested releases and documented bugs.']}],
    'education': [{'id': 'edu', 'degree': 'BS Computer Science', 'school': 'Example University',
                   'location': 'Example City', 'startDate': '', 'endDate': '', 'gpa': '3.5'}],
    'awards': [{'id': 'award', 'title': 'Example Award', 'issuer': 'Example University', 'date': '2025', 'description': 'Recognized for **teamwork**.'}],
    'projects': [{'id': 'proj', 'name': 'Example Project', 'link': 'https://example.com/project',
                  'startDate': "Jun '25", 'endDate': 'Present',
                  'description': 'Created a **local-first application** with an editable workspace → export flow.',
                  'techStack': ['TypeScript', 'React']}],
    'skills': [{'category': 'Programming', 'items': ['Python', 'JavaScript', 'TypeScript']}],
}

def assert_pdf(path, expected_markers, min_pages=1):
    doc = fitz.open(path)
    assert len(doc) >= min_pages
    text = '\n'.join(page.get_text() for page in doc)
    assert '**' not in text
    for marker in expected_markers:
        assert marker in text, marker
    for page in doc:
        assert abs(page.rect.width - 595.28) < 1 and abs(page.rect.height - 841.89) < 1
        for block in page.get_text('blocks'):
            assert block[0] >= 26 and block[2] <= page.rect.width - 25 and block[3] <= page.rect.height - 24, block
    assert any(link.get('uri') == 'https://example.com/project' for pg in doc for link in pg.get_links())
    return len(doc)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), headless=True, args=['--no-sandbox', '--disable-dev-shm-usage'])
    ctx = browser.new_context(viewport={'width': 1440, 'height': 960}, accept_downloads=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(url)
    button = page.get_by_role('button', name='Export resume as PDF')
    def load(source, name):
        path = out / (name + '.json')
        path.write_text(json.dumps({'data': source, 'sections': sections, 'activeTemplate': 'modern'}))
        page.locator('input[type=file]').set_input_files(path)
        page.wait_for_function("document.querySelector('.preview-status')?.textContent.includes('PDF preview') && !document.querySelector('[aria-label=\"Export resume as PDF\"]').disabled", timeout=120000)
        with page.expect_download(timeout=30000) as dl:
            button.click()
        pdfpath = out / (name + '.pdf')
        dl.value.save_as(pdfpath)
        return pdfpath
    one = load(data, 'one-page')
    assert assert_pdf(one, ['Alex Example', 'accessible interfaces', 'Example Award', 'local-first application', 'TypeScript']) == 1
    assert page.locator('.preview-page canvas').count() == 1
    # Multiple long entries, including an individual project longer than one A4 page.
    data['projects'][0]['description'] = '\n'.join(f'Marker-{i:03} A long descriptive paragraph with accurate text extraction, wrapping and layout. ' * 5 for i in range(85))
    long = load(data, 'long')
    count = assert_pdf(long, [f'Marker-{i:03}' for i in range(85)], min_pages=2)
    page.wait_for_function("n=>document.querySelectorAll('.preview-page canvas').length===n", arg=count, timeout=120000)
    page.reload()
    page.wait_for_function("document.querySelector('.preview-status')?.textContent.includes('PDF preview')", timeout=120000)
    page.wait_for_function("n=>document.querySelectorAll('.preview-page canvas').length===n", arg=count, timeout=120000)
    # Mobile preview should fit the viewport and still offer the PDF export.
    mobile = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, device_scale_factor=1)
    mobile.goto(url)
    mobile.get_by_role('button', name='Preview', exact=True).click()
    mobile.wait_for_selector('.preview-page canvas')
    assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    browser.close()
    print(f'PASS: selectable A4 PDF, embedded links, matching previews, {count}-page long document, persistence and mobile')
