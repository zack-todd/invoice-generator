import boto3
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config

def get_client():
    kwargs = dict(region_name="eu-west-1")
    if config.ENV == "local":
        kwargs["endpoint_url"] = config.S3_ENDPOINT
        kwargs["aws_access_key_id"] = "fake"
        kwargs["aws_secret_access_key"] = "fake"
    return boto3.client("s3", **kwargs)

def upload_pdf(key, pdf_bytes):
    client = get_client()
    client.put_object(Bucket=config.DATA_BUCKET, Key=key, Body=pdf_bytes, ContentType="application/pdf")

def get_presigned_url(key, expiry=3600):
    client = get_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": config.DATA_BUCKET, "Key": key},
        ExpiresIn=expiry
    )

def get_presigned_post(key, content_type, max_bytes=10 * 1024 * 1024):
    client = get_client()
    return client.generate_presigned_post(
        Bucket=config.DATA_BUCKET,
        Key=key,
        Conditions=[
            ["content-length-range", 1, max_bytes],
            {"Content-Type": content_type},
        ],
        ExpiresIn=900,
    )
