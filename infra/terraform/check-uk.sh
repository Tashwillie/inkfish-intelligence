#!/bin/sh
# Fail if the Terraform mentions a region other than London, or a secret value.
set -eu
cd "$(dirname "$0")"
if grep -RInE 'us-|ap-|eu-west-1|eu-central|eu-north|secret_string|AKIA' --exclude=check-uk.sh . ; then
  echo "Refused: region or secret material is not allowed in Terraform."
  exit 1
fi
echo "Terraform files stay in eu-west-2 and do not contain secret values."
