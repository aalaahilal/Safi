#!/usr/bin/env bash
# الاستخدام: ./deploy.sh https://github.com/USER/REPO.git
# يعمل مع مستودع جديد فارغ، ومع مستودع فيه ملفات (يحفظ القديم في فرع جديد).
set -e
REPO="$1"
[ -z "$REPO" ] && { echo "الاستخدام: ./deploy.sh <رابط-المستودع>"; exit 1; }
SRC="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
git clone "$REPO" "$TMP/repo"
cd "$TMP/repo"
if git rev-parse HEAD >/dev/null 2>&1; then
  BR="$(git rev-parse --abbrev-ref HEAD)"
  OLD="old-version-$(date +%Y%m%d)"
  git branch "$OLD"
  git push origin "$OLD"
  git rm -rq . || true
  echo "تم حفظ القديم في الفرع $OLD"
else
  BR="main"
  git checkout -b main
fi
for f in index.html app.js config.js schema.sql README.md; do cp "$SRC/$f" .; done
git add .
git commit -m "Safi: كشتة وشاليه وجاخور"
git push -u origin "$BR"
echo "تم الرفع على الفرع $BR"
