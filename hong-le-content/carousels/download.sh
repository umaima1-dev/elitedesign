#!/usr/bin/env bash
# Run on a computer with normal internet access. Instagram image links expire, so run soon after the scrape.
cd "$(dirname "$0")"
while IFS=$'\t' read -r code n url; do
  mkdir -p "$code"
  curl -s -L -o "$code/slide-$(printf %02d "$n").jpg" "$url"
done < slide-urls.tsv
echo done
