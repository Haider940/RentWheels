#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v pandoc >/dev/null || { echo 'Install Pandoc to regenerate Word documents.' >&2; exit 1; }
pandoc docs/SETUP_GUIDE.md --standalone --resource-path=docs -o docs/RentWheels_Setup_Guide.docx
pandoc docs/PROJECT_DOCUMENTATION.md --standalone --resource-path=docs -o docs/RentWheels_Project_Documentation.docx
python scripts/style-docs.py
