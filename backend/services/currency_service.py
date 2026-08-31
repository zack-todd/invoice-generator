import requests
from datetime import date, datetime, timezone
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config
from services.dynamo_client import get_resource

CACHE_TABLE = "InvoiceCounters"  # reuse the same table, different key prefix

def _today_key():
    return f"rate_GBP_{date.today().isoformat()}"

def _fetch_rates():
    url = "https://api.exchangerate-api.com/v4/latest/GBP"
    if config.EXCHANGE_RATE_API_KEY:
        url = f"https://v6.exchangerate-api.com/v6/{config.EXCHANGE_RATE_API_KEY}/latest/GBP"
    resp = requests.get(url, timeout=5)
    resp.raise_for_status()
    return resp.json().get("rates", {})

def _get_cached_rates():
    table = get_resource().Table(config.COUNTERS_TABLE)
    key = _today_key()
    item = table.get_item(Key={"counterId": key}).get("Item")
    if item:
        return item["rates"]
    # Try any recent cache
    resp = table.scan(
        FilterExpression="begins_with(counterId, :p)",
        ExpressionAttributeValues={":p": "rate_GBP_"},
    )
    items = sorted(resp.get("Items", []), key=lambda x: x["counterId"], reverse=True)
    if items:
        return items[0]["rates"]
    return None

def _save_rates(rates):
    table = get_resource().Table(config.COUNTERS_TABLE)
    table.put_item(Item={"counterId": _today_key(), "rates": rates})

def get_rates():
    try:
        rates = _fetch_rates()
        _save_rates(rates)
        return rates
    except Exception:
        cached = _get_cached_rates()
        if cached:
            return cached
        raise RuntimeError("No exchange rates available")

def convert(amount, from_currency, to_currency="GBP"):
    if from_currency == to_currency:
        return round(amount, 2), 1.0
    rates = get_rates()
    # rates are relative to GBP base
    rate_from = rates.get(from_currency, 1.0)
    rate_to = rates.get(to_currency, 1.0)
    rate = rate_to / rate_from
    return round(amount * rate, 2), round(rate, 6)
