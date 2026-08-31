import uuid
import json
import csv
import io
from datetime import date, datetime, timedelta
from flask import Flask, request, jsonify, g
from flask_cors import CORS
import config
from services.dynamo_client import get_resource
from services.s3_client import upload_pdf, get_presigned_url, get_presigned_post
from services.invoice_counter import next_invoice_number
from services.currency_service import convert
from services.pdf_generator import generate as generate_pdf
from services.email_service import send_invoice

app = Flask(__name__)
CORS(app)

COMPANY_INFO = {
    "name": "Your Company Name",
    "address": "123 Business Street, London, UK",
    "email": "invoices@yourcompany.com",
}

# --- Auth (local only) ---

@app.before_request
def attach_user():
    g.user_id = request.headers.get("X-User-Id", "user1")

# --- Helpers ---

def _table():
    return get_resource().Table(config.INVOICES_TABLE)

def _build_invoice_item(data, invoice_id, number, status="finalised"):
    line_items = data.get("line_items", [])
    expenses_raw = data.get("expenses", [])

    # Convert expenses to GBP
    expenses = []
    for exp in expenses_raw:
        gbp, rate = convert(exp["amount"], exp["currency"])
        expenses.append({**exp, "gbp_equivalent": float(gbp), "rate_used": float(rate)})

    subtotal = sum(i["quantity"] * i["unit_price"] for i in line_items)
    vat_enabled = data.get("vat_enabled", True)
    vat_amount = round(subtotal * 0.20, 2) if vat_enabled else 0
    total = round(subtotal + vat_amount, 2)

    today = date.today().isoformat()
    due_date = (date.today() + timedelta(days=30)).isoformat()

    return {
        "userId": g.user_id,
        "invoiceId": invoice_id,
        "number": number,
        "status": status,
        "invoiceDate": data.get("invoice_date", today),
        "dueDate": data.get("due_date", due_date),
        "clientName": data.get("client_name", ""),
        "clientEmail": data.get("client_email", ""),
        "clientAddress": data.get("client_address", ""),
        "currency": data.get("currency", "GBP"),
        "vatEnabled": vat_enabled,
        "subtotal": str(subtotal),
        "vatAmount": str(vat_amount),
        "total": str(total),
        "lineItems": line_items,
        "expenses": expenses,
        "notes": data.get("notes", ""),
        "receiptKeys": data.get("receipt_keys", []),
        "createdAt": datetime.utcnow().isoformat(),
    }

# --- Routes ---

@app.post("/invoices")
def create_invoice():
    data = request.get_json()
    invoice_id = str(uuid.uuid4())
    number = next_invoice_number()
    item = _build_invoice_item(data, invoice_id, number)

    invoice_for_pdf = {
        "number": number,
        "date": item["invoiceDate"],
        "due_date": item["dueDate"],
        "client_name": item["clientName"],
        "client_email": item["clientEmail"],
        "client_address": item["clientAddress"],
        "currency": item["currency"],
        "vat_enabled": item["vatEnabled"],
        "notes": item["notes"],
    }
    pdf_bytes = generate_pdf(invoice_for_pdf, data.get("line_items", []), item["expenses"], COMPANY_INFO)
    pdf_key = f"invoices/{g.user_id}/{invoice_id}.pdf"
    upload_pdf(pdf_key, pdf_bytes)
    item["pdfKey"] = pdf_key

    _table().put_item(Item=item)
    return jsonify({"invoiceId": invoice_id, "number": number, "total": item["total"]}), 201

@app.put("/invoices/<invoice_id>")
def update_invoice(invoice_id):
    data = request.get_json()
    existing = _table().get_item(Key={"userId": g.user_id, "invoiceId": invoice_id}).get("Item")
    if not existing:
        return jsonify({"error": "Not found"}), 404

    item = _build_invoice_item(data, invoice_id, existing["number"])
    invoice_for_pdf = {
        "number": existing["number"],
        "date": item["invoiceDate"],
        "due_date": item["dueDate"],
        "client_name": item["clientName"],
        "client_email": item["clientEmail"],
        "client_address": item["clientAddress"],
        "currency": item["currency"],
        "vat_enabled": item["vatEnabled"],
        "notes": item["notes"],
    }
    pdf_bytes = generate_pdf(invoice_for_pdf, data.get("line_items", []), item["expenses"], COMPANY_INFO)
    pdf_key = existing.get("pdfKey", f"invoices/{g.user_id}/{invoice_id}.pdf")
    upload_pdf(pdf_key, pdf_bytes)
    item["pdfKey"] = pdf_key

    _table().put_item(Item=item)
    return jsonify({"invoiceId": invoice_id, "number": existing["number"]}), 200

@app.get("/invoices")
def list_invoices():
    from boto3.dynamodb.conditions import Key, Attr
    table = _table()
    kwargs = {
        "IndexName": "UserDateIndex",
        "KeyConditionExpression": Key("userId").eq(g.user_id),
    }
    filters = []
    if request.args.get("clientName"):
        filters.append(Attr("clientName").contains(request.args["clientName"]))
    if request.args.get("status"):
        filters.append(Attr("status").eq(request.args["status"]))
    if filters:
        expr = filters[0]
        for f in filters[1:]:
            expr = expr & f
        kwargs["FilterExpression"] = expr
    if request.args.get("startDate"):
        kwargs["KeyConditionExpression"] &= Key("invoiceDate").gte(request.args["startDate"])
    if request.args.get("nextToken"):
        kwargs["ExclusiveStartKey"] = json.loads(request.args["nextToken"])

    resp = table.query(**kwargs)
    result = {"items": resp.get("Items", [])}
    if "LastEvaluatedKey" in resp:
        result["nextToken"] = json.dumps(resp["LastEvaluatedKey"])
    return jsonify(result)

@app.get("/invoices/<invoice_id>")
def get_invoice(invoice_id):
    item = _table().get_item(Key={"userId": g.user_id, "invoiceId": invoice_id}).get("Item")
    if not item:
        return jsonify({"error": "Not found"}), 404
    if item.get("pdfKey"):
        item["pdfUrl"] = get_presigned_url(item["pdfKey"])
    return jsonify(item)

@app.post("/invoices/<invoice_id>/send")
def send_invoice_email(invoice_id):
    data = request.get_json()
    item = _table().get_item(Key={"userId": g.user_id, "invoiceId": invoice_id}).get("Item")
    if not item:
        return jsonify({"error": "Not found"}), 404

    # Re-fetch PDF from S3
    import boto3
    s3 = __import__("services.s3_client", fromlist=["get_client"]).get_client()
    obj = s3.get_object(Bucket=config.DATA_BUCKET, Key=item["pdfKey"])
    pdf_bytes = obj["Body"].read()

    to_address = data.get("to", item["clientEmail"])
    message = data.get("message", "Please find your invoice attached.")
    send_invoice(to_address, item["number"], pdf_bytes, message)

    _table().update_item(
        Key={"userId": g.user_id, "invoiceId": invoice_id},
        UpdateExpression="SET #s = :s",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":s": "sent"},
    )
    return jsonify({"sent": True})

@app.post("/drafts")
def save_draft():
    data = request.get_json()
    invoice_id = str(uuid.uuid4())
    item = {
        "userId": g.user_id,
        "invoiceId": invoice_id,
        "status": "draft",
        "invoiceDate": date.today().isoformat(),
        "createdAt": datetime.utcnow().isoformat(),
        **{k: v for k, v in data.items()},
    }
    _table().put_item(Item=item)
    return jsonify({"invoiceId": invoice_id}), 201

@app.put("/drafts/<invoice_id>")
def update_draft(invoice_id):
    data = request.get_json()
    existing = _table().get_item(Key={"userId": g.user_id, "invoiceId": invoice_id}).get("Item")
    if not existing:
        return jsonify({"error": "Not found"}), 404
    existing.update(data)
    existing["status"] = "draft"
    _table().put_item(Item=existing)
    return jsonify({"invoiceId": invoice_id})

@app.post("/upload-url")
def upload_url():
    data = request.get_json()
    content_type = data.get("contentType", "")
    allowed = {"image/jpeg", "image/png", "application/pdf"}
    if content_type not in allowed:
        return jsonify({"error": "File type not allowed"}), 400
    key = f"receipts/{g.user_id}/{uuid.uuid4()}"
    presigned = get_presigned_post(key, content_type)
    return jsonify({"url": presigned["url"], "fields": presigned["fields"], "key": key})

@app.get("/export/csv")
def export_csv():
    from boto3.dynamodb.conditions import Key
    resp = _table().query(
        IndexName="UserDateIndex",
        KeyConditionExpression=Key("userId").eq(g.user_id),
    )
    items = resp.get("Items", [])

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Invoice Number", "Date", "Client", "Status", "Currency", "Subtotal", "VAT", "Total"])
    for item in items:
        writer.writerow([
            item.get("number", ""),
            item.get("invoiceDate", ""),
            item.get("clientName", ""),
            item.get("status", ""),
            item.get("currency", "GBP"),
            item.get("subtotal", ""),
            item.get("vatAmount", ""),
            item.get("total", ""),
        ])

    from flask import Response
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=invoices.csv"},
    )

if __name__ == "__main__":
    app.run(debug=True, port=5000)
