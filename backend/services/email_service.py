import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email.mime.text import MIMEText
from email import encoders
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config

def send_invoice(to_address, invoice_number, pdf_bytes, message="Please find your invoice attached."):
    msg = MIMEMultipart()
    msg["From"] = config.SES_SENDER
    msg["To"] = to_address
    msg["Subject"] = f"Invoice {invoice_number}"

    msg.attach(MIMEText(message, "plain"))

    part = MIMEBase("application", "pdf")
    part.set_payload(pdf_bytes)
    encoders.encode_base64(part)
    part.add_header("Content-Disposition", f'attachment; filename="{invoice_number}.pdf"')
    msg.attach(part)

    with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT) as server:
        server.sendmail(config.SES_SENDER, to_address, msg.as_string())
