from datetime import date
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config
from services.dynamo_client import get_resource

def _fiscal_year_key(today=None):
    today = today or date.today()
    if today.month >= 4:
        return f"{today.year}-{today.year + 1}"
    return f"{today.year - 1}-{today.year}"

def next_invoice_number(today=None):
    table = get_resource().Table(config.COUNTERS_TABLE)
    fy_key = _fiscal_year_key(today)
    response = table.update_item(
        Key={"counterId": fy_key},
        UpdateExpression="ADD currentValue :inc",
        ExpressionAttributeValues={":inc": 1},
        ReturnValues="UPDATED_NEW",
    )
    value = int(response["Attributes"]["currentValue"])
    # Format: INV-2526-0001
    short_fy = fy_key.replace("-", "")[2:6]
    return f"INV-{short_fy}-{value:04d}"
