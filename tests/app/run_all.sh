#!/usr/bin/env bash
# Click through the whole app with made-up data. About 5 minutes.
cd "$(dirname "$0")"
bad=0
for t in walk_map walk_accounts walk_courts_photos walk_colors; do
  echo "== $t"
  python3 $t.py > /tmp/$t.log 2>&1 || { echo "STOPPED EARLY"; bad=1; }
  grep -vE 'connect_rej|agent-proxy' /tmp/$t.log | cut -c1-260
  if grep -qE 'crashed [1-9]|OVERFLOW|PAGEERR' /tmp/$t.log; then echo "PROBLEM ABOVE"; bad=1; fi
done
[ $bad = 0 ] && echo "ALL WALKS FINISHED" || echo "SOMETHING FAILED"
exit $bad
