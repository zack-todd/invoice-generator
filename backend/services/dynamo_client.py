import boto3
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config

def get_client():
    kwargs = dict(region_name="eu-west-1")
    if config.ENV == "local":
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
        kwargs["aws_access_key_id"] = "fake"
        kwargs["aws_secret_access_key"] = "fake"
    return boto3.client("dynamodb", **kwargs)

def get_resource():
    kwargs = dict(region_name="eu-west-1")
    if config.ENV == "local":
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
        kwargs["aws_access_key_id"] = "fake"
        kwargs["aws_secret_access_key"] = "fake"
    return boto3.resource("dynamodb", **kwargs)
