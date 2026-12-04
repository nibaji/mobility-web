# Upcoming changelog

## (next release)

- Safari can open the site. The offline shell is cached from `/`, and redirected responses are copied before the service worker answers, because Cloudflare redirects `/index.html` to `/` and Safari rejects that redirected response.
