// Old /v2/ links (incl. /v2/#live) now point at the dashboard root; keep the #hash.
location.replace('/' + location.hash);
