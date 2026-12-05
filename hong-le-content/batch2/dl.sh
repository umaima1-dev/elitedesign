#!/bin/bash
cd "$(dirname "$0")"
mkdir -p carousels
dl(){ code=$1; n=$2; url=$3; mkdir -p carousels/$code; [ -s carousels/$code/slide-$n.jpg ] || curl -s -m 40 --retry 2 -o carousels/$code/slide-$n.jpg "$url"; }
export -f dl
cut -f1-3 slide-urls.tsv | xargs -P 8 -L 1 -d '\n' bash -c 'IFS=$'"'"'\t'"'"' read -r a b c <<< "$0"; dl "$a" "$b" "$c"'
