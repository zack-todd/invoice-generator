import os

DYNAMODB_ENDPOINT    = os.getenv("DYNAMODB_ENDPOINT", "http://localhost:8000")
S3_ENDPOINT          = os.getenv("S3_ENDPOINT", "http://localhost:4566")
SMTP_HOST            = os.getenv("SMTP_HOST", "localhost")
SMTP_PORT            = int(os.getenv("SMTP_PORT", "1025"))
SES_SENDER           = os.getenv("SES_SENDER", "invoices@localhost")
INVOICES_TABLE       = os.getenv("INVOICES_TABLE", "Invoices")
COUNTERS_TABLE       = os.getenv("COUNTERS_TABLE", "InvoiceCounters")
DATA_BUCKET          = os.getenv("DATA_BUCKET", "invoices-app-data")
EXCHANGE_RATE_API_KEY = os.getenv("EXCHANGE_RATE_API_KEY", "")
ENV                  = os.getenv("ENV", "local")
