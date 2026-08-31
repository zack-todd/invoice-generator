import os
import io
from jinja2 import Environment, FileSystemLoader
from weasyprint import HTML, CSS
import pypdf

TEMPLATES_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "pdf_templates")

def _render_html(template_name, context):
    env = Environment(loader=FileSystemLoader(TEMPLATES_DIR))
    template = env.get_template(template_name)
    return template.render(**context)

def _html_to_pdf(html_string):
    css_path = os.path.join(TEMPLATES_DIR, "invoice.css")
    return HTML(string=html_string, base_url=TEMPLATES_DIR).write_pdf(
        stylesheets=[CSS(filename=css_path)]
    )

def generate(invoice, line_items, expenses, company_info):
    pdfs = []

    # Page 1: invoice
    subtotal = sum(i["quantity"] * i["unit_price"] for i in line_items)
    for item in line_items:
        item["total"] = item["quantity"] * item["unit_price"]

    vat_amount = round(subtotal * 0.20, 2) if invoice.get("vat_enabled") else 0
    total = round(subtotal + vat_amount, 2)

    invoice_ctx = {
        "invoice": {
            **invoice,
            "subtotal": subtotal,
            "vat_amount": vat_amount,
            "total": total,
        },
        "line_items": line_items,
        "company_name": company_info.get("name", ""),
        "company_address": company_info.get("address", ""),
        "company_email": company_info.get("email", ""),
    }
    html = _render_html("invoice.html", invoice_ctx)
    pdfs.append(_html_to_pdf(html))

    # Page 2: expenses (only if there are any)
    if expenses:
        expenses_by_category = {}
        category_totals = {}
        for exp in expenses:
            cat = exp.get("category", "Other")
            expenses_by_category.setdefault(cat, []).append(exp)
            category_totals[cat] = category_totals.get(cat, 0) + exp.get("gbp_equivalent", 0)

        grand_total = sum(category_totals.values())
        expenses_ctx = {
            "invoice_number": invoice.get("number", ""),
            "company_name": company_info.get("name", ""),
            "expenses_by_category": expenses_by_category,
            "category_totals": category_totals,
            "grand_total": grand_total,
        }
        html = _render_html("expenses.html", expenses_ctx)
        pdfs.append(_html_to_pdf(html))

    # Merge all PDFs
    writer = pypdf.PdfWriter()
    for pdf_bytes in pdfs:
        reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
        for page in reader.pages:
            writer.add_page(page)

    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()
